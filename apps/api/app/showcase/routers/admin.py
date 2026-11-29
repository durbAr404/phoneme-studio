"""Admin dashboard API.

Reads are open to admins and the read-only demo (which only ever sees `is_demo` rows);
every write requires a real admin and is recorded in the audit log.
"""

import csv
import io
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

from fastapi import APIRouter, Body, Depends, HTTPException, Query, Request
from fastapi.responses import PlainTextResponse
from sqlalchemy import func, or_, select, text
from sqlalchemy.orm import Session, selectinload

from ...config import get_settings
from ...db import get_db
from ...models import (
    Activity,
    ActivityVersion,
    AuditLog,
    AuthEvent,
    ErrorEvent,
    Play,
    RequestMetric,
    UserSession,
    WebVital,
    Word,
    WordList,
    WordSuggestion,
)
from ...phonemes import tokenize
from ...schemas import ActivityIn, ActivityPatch, OfficialWordIn, SiteSettingsIn, WordPatch
from ...security.deps import admin_reader, admin_writer
from ...security.sessions import Principal
from ...serializers import activity_out, snapshot, word_out
from ...services import site_settings
from ...services.audit import audit
from .teacher import summarise_plays

router = APIRouter(prefix="/admin", tags=["admin"])


def _since(days: int) -> datetime:
    return datetime.now(UTC) - timedelta(days=days)


# ---------- Overview ----------
@router.get("/overview")
def overview(principal: Principal = Depends(admin_reader), db: Session = Depends(get_db)) -> dict[str, Any]:
    demo = principal.is_demo
    week = _since(7)
    plays_q = select(Play).where(Play.is_demo.is_(demo), Play.created_at > week)
    plays = db.scalars(plays_q).all()
    by_day: dict[str, int] = {}
    for i in range(6, -1, -1):
        by_day[(datetime.now(UTC) - timedelta(days=i)).strftime("%a")] = 0
    for p in plays:
        key = p.created_at.strftime("%a")
        if key in by_day:
            by_day[key] += 1
    titles = dict(db.execute(select(Activity.id, Activity.title)).all())
    counts: dict[str, int] = {}
    for p in plays:
        if p.activity_id:
            name = titles.get(p.activity_id, "Unknown")
            counts[name] = counts.get(name, 0) + 1
    published = db.scalar(
        select(func.count()).where(Activity.is_published.is_(True), Activity.is_demo.is_(demo), Activity.deleted_at.is_(None))
    )
    errors = db.scalar(select(func.coalesce(func.sum(ErrorEvent.count), 0)).where(ErrorEvent.last_seen > week))
    return {
        "plays": len(plays),
        "finished_pct": round(100 * sum(1 for p in plays if p.solved == p.total) / len(plays)) if plays else 0,
        "players": len({p.player_id for p in plays}),
        "published": published or 0,
        "errors": 2 if demo else int(errors or 0),
        "per_day": [{"day": k, "plays": v} for k, v in by_day.items()],
        "top": sorted(({"title": k, "plays": v} for k, v in counts.items()), key=lambda x: -x["plays"])[:5],
    }


# ---------- Activities ----------
def _official(db: Session, principal: Principal, activity_id: uuid.UUID) -> Activity:
    act = db.get(Activity, activity_id)
    if not act or not act.is_official or act.is_demo != principal.is_demo or act.deleted_at:
        raise HTTPException(404, "Activity not found.")
    return act


@router.get("/activities")
def list_activities(
    status: str = Query("all", pattern=r"^(all|published|draft|featured)$"),
    principal: Principal = Depends(admin_reader),
    db: Session = Depends(get_db),
) -> list[dict[str, Any]]:
    stmt = select(Activity).where(Activity.is_official.is_(True), Activity.is_demo.is_(principal.is_demo), Activity.deleted_at.is_(None))
    if status == "published":
        stmt = stmt.where(Activity.is_published.is_(True))
    elif status == "draft":
        stmt = stmt.where(Activity.is_published.is_(False))
    elif status == "featured":
        stmt = stmt.where(Activity.is_featured.is_(True))
    plays = dict(db.execute(select(Play.activity_id, func.count()).group_by(Play.activity_id)).all())
    rows = db.scalars(stmt.order_by(Activity.updated_at.desc())).all()
    return [{**activity_out(a, detail=False), "plays": plays.get(a.id, 0)} for a in rows]


@router.get("/activities/{activity_id}")
def get_activity(activity_id: uuid.UUID, principal: Principal = Depends(admin_reader), db: Session = Depends(get_db)) -> dict[str, Any]:
    return activity_out(_official(db, principal, activity_id))


@router.post("/activities", status_code=201)
def create_activity(
    body: ActivityIn, request: Request, principal: Principal = Depends(admin_writer), db: Session = Depends(get_db)
) -> dict[str, Any]:
    act = Activity(
        kind=body.kind,
        title=body.title,
        instructions=body.instructions,
        settings=body.settings.model_dump(),
        words=[w.model_dump() for w in body.words],
        is_official=True,
    )
    db.add(act)
    db.flush()
    db.add(ActivityVersion(activity_id=act.id, version=1, snapshot=snapshot(act), created_by=principal.email))
    audit(db, request, principal, "activity.create", "activity", str(act.id), f"Created {act.title}", after=snapshot(act))
    db.commit()
    return activity_out(act)


@router.patch("/activities/{activity_id}")
def update_activity(
    activity_id: uuid.UUID,
    body: ActivityPatch,
    request: Request,
    principal: Principal = Depends(admin_writer),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    act = _official(db, principal, activity_id)
    before = snapshot(act)
    data = body.model_dump(exclude_unset=True)
    if body.settings is not None:
        data["settings"] = body.settings.model_dump()
    if body.words is not None:
        data["words"] = [w.model_dump() for w in body.words]
    for key, value in data.items():
        setattr(act, key, value)
    act.version += 1
    db.add(ActivityVersion(activity_id=act.id, version=act.version, snapshot=snapshot(act), created_by=principal.email))
    changed = ", ".join(sorted(data)) or "nothing"
    audit(db, request, principal, "activity.update", "activity", str(act.id), f"Changed {changed} on {act.title}", before, snapshot(act))
    db.commit()
    return activity_out(act)


@router.delete("/activities/{activity_id}", status_code=204)
def delete_activity(
    activity_id: uuid.UUID, request: Request, principal: Principal = Depends(admin_writer), db: Session = Depends(get_db)
) -> None:
    act = _official(db, principal, activity_id)
    act.deleted_at = datetime.now(UTC)
    act.is_published = False
    audit(db, request, principal, "activity.delete", "activity", str(act.id), f"Deleted {act.title}", before=snapshot(act))
    db.commit()


@router.get("/activities/{activity_id}/versions")
def versions(activity_id: uuid.UUID, principal: Principal = Depends(admin_reader), db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    _official(db, principal, activity_id)
    rows = db.scalars(
        select(ActivityVersion).where(ActivityVersion.activity_id == activity_id).order_by(ActivityVersion.version.desc())
    ).all()
    return [
        {"version": v.version, "created_at": v.created_at.isoformat(), "by": v.created_by, "title": v.snapshot.get("title")} for v in rows
    ]


@router.post("/activities/{activity_id}/restore/{version}")
def restore_version(
    activity_id: uuid.UUID, version: int, request: Request, principal: Principal = Depends(admin_writer), db: Session = Depends(get_db)
) -> dict[str, Any]:
    act = _official(db, principal, activity_id)
    v = db.scalar(select(ActivityVersion).where(ActivityVersion.activity_id == activity_id, ActivityVersion.version == version))
    if not v:
        raise HTTPException(404, "Version not found.")
    before = snapshot(act)
    for key in ("title", "instructions", "settings", "words"):
        setattr(act, key, v.snapshot[key])
    act.version += 1
    db.add(ActivityVersion(activity_id=act.id, version=act.version, snapshot=snapshot(act), created_by=principal.email))
    audit(db, request, principal, "activity.restore", "activity", str(act.id), f"Restored version {version}", before, snapshot(act))
    db.commit()
    return activity_out(act)


# ---------- Word lists ----------
@router.get("/words")
def admin_words(
    q: str = Query("", max_length=40), principal: Principal = Depends(admin_reader), db: Session = Depends(get_db)
) -> list[dict[str, Any]]:
    stmt = select(Word).where(Word.is_official.is_(True)).options(selectinload(Word.lists))
    if q:
        stmt = stmt.where(Word.english.ilike(f"%{q}%"))
    return [word_out(w) for w in db.scalars(stmt.order_by(Word.english).limit(500)).all()]


def _set_lists(db: Session, word: Word, list_ids: list[int]) -> None:
    word.lists = list(db.scalars(select(WordList).where(WordList.id.in_(list_ids))).all()) if list_ids else []


@router.post("/words", status_code=201)
def add_word(
    body: OfficialWordIn, request: Request, principal: Principal = Depends(admin_writer), db: Session = Depends(get_db)
) -> dict[str, Any]:
    english = body.english.lower()
    if db.scalar(select(Word).where(Word.english == english, Word.is_official.is_(True))):
        raise HTTPException(409, f"'{english}' is already in the library.")
    word = Word(english=english, phonemes=body.phonemes, phoneme_count=len(body.phonemes), is_official=True)
    _set_lists(db, word, body.list_ids)
    db.add(word)
    db.flush()
    audit(db, request, principal, "word.create", "word", str(word.id), f"Added {english}", after={"phonemes": body.phonemes})
    db.commit()
    return word_out(word)


@router.patch("/words/{word_id}")
def edit_word(
    word_id: int, body: WordPatch, request: Request, principal: Principal = Depends(admin_writer), db: Session = Depends(get_db)
) -> dict[str, Any]:
    word = db.get(Word, word_id)
    if not word or not word.is_official:
        raise HTTPException(404, "Word not found.")
    before = word_out(word)
    if body.english is not None:
        word.english = body.english.lower()
    if body.phonemes is not None:
        word.phonemes = body.phonemes
        word.phoneme_count = len(body.phonemes)
    if body.list_ids is not None:
        _set_lists(db, word, body.list_ids)
    audit(db, request, principal, "word.update", "word", str(word.id), f"Edited {word.english}", before, word_out(word))
    db.commit()
    return word_out(word)


@router.delete("/words/{word_id}", status_code=204)
def delete_word(word_id: int, request: Request, principal: Principal = Depends(admin_writer), db: Session = Depends(get_db)) -> None:
    word = db.get(Word, word_id)
    if not word or not word.is_official:
        raise HTTPException(404, "Word not found.")
    audit(db, request, principal, "word.delete", "word", str(word.id), f"Deleted {word.english}", before=word_out(word))
    db.delete(word)
    db.commit()


@router.post("/words/import")
def import_words(
    request: Request,
    csv_text: str = Body(..., media_type="text/plain", max_length=100_000),
    principal: Principal = Depends(admin_writer),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """CSV with columns: english, sounds (e.g. 'thin, θ ɪ n'). Bad rows are reported, not imported."""
    added, skipped, errors = 0, 0, []
    for line_no, row in enumerate(csv.reader(io.StringIO(csv_text)), start=1):
        if not row or (line_no == 1 and row[0].strip().lower() == "english"):
            continue
        if len(row) < 2:
            errors.append({"line": line_no, "error": "Needs a word and its sounds"})
            continue
        english = row[0].strip().lower()
        phonemes, unknown = tokenize(row[1])
        if unknown or not phonemes or len(phonemes) > 12 or not english or len(english) > 60:
            errors.append({"line": line_no, "error": f"Couldn't read the sounds for '{english}'"})
            continue
        if db.scalar(select(Word).where(Word.english == english, Word.is_official.is_(True))):
            skipped += 1
            continue
        db.add(Word(english=english, phonemes=phonemes, phoneme_count=len(phonemes), is_official=True))
        added += 1
    audit(db, request, principal, "word.import", "word", "-", f"Imported {added} words from CSV")
    db.commit()
    return {"added": added, "skipped": skipped, "errors": errors[:50]}


@router.get("/suggestions")
def suggestions(principal: Principal = Depends(admin_reader), db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    rows = db.scalars(
        select(WordSuggestion)
        .where(WordSuggestion.status == "pending", WordSuggestion.is_demo.is_(principal.is_demo))
        .order_by(WordSuggestion.created_at)
    ).all()
    return [
        {
            "id": s.id,
            "english": s.english,
            "phonemes": s.phonemes,
            "source": s.source,
            "provider": s.provider,
            "confidence": s.confidence,
            "created_at": s.created_at.isoformat(),
        }
        for s in rows
    ]


@router.post("/suggestions/{sid}/{decision}")
def review_suggestion(
    sid: int, decision: str, request: Request, principal: Principal = Depends(admin_writer), db: Session = Depends(get_db)
) -> dict[str, str]:
    if decision not in ("approve", "reject"):
        raise HTTPException(404, "Unknown action")
    s = db.get(WordSuggestion, sid)
    if not s or s.status != "pending":
        raise HTTPException(404, "Suggestion not found.")
    s.status = "approved" if decision == "approve" else "rejected"
    s.reviewed_by = principal.user.id if principal.user else None
    s.reviewed_at = datetime.now(UTC)
    if decision == "approve" and not db.scalar(select(Word).where(Word.english == s.english, Word.is_official.is_(True))):
        db.add(Word(english=s.english, phonemes=s.phonemes, phoneme_count=len(s.phonemes), is_official=True))
    audit(db, request, principal, f"suggestion.{decision}", "suggestion", str(s.id), f"{s.status.title()} {s.english}")
    db.commit()
    return {"status": s.status}


@router.get("/lists")
def admin_lists(principal: Principal = Depends(admin_reader), db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    return [{"id": lst.id, "slug": lst.slug, "name": lst.name} for lst in db.scalars(select(WordList).order_by(WordList.sort_order)).all()]


# ---------- Results ----------
def _plays_for(db: Session, principal: Principal, activity_id: uuid.UUID | None) -> list[Play]:
    stmt = select(Play).where(Play.is_demo.is_(principal.is_demo), Play.activity_id.is_not(None))
    if activity_id:
        stmt = stmt.where(Play.activity_id == activity_id)
    return list(db.scalars(stmt.order_by(Play.created_at.desc()).limit(1000)).all())


@router.get("/results")
def results(
    activity_id: uuid.UUID | None = None, principal: Principal = Depends(admin_reader), db: Session = Depends(get_db)
) -> dict[str, Any]:
    return summarise_plays(_plays_for(db, principal, activity_id))


@router.get("/results.csv", response_class=PlainTextResponse)
def results_csv(
    activity_id: uuid.UUID | None = None, principal: Principal = Depends(admin_reader), db: Session = Depends(get_db)
) -> PlainTextResponse:
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["player", "solved", "total", "minutes", "played_at"])
    for p in _plays_for(db, principal, activity_id):
        name = (p.nickname or f"Player {p.player_id[-3:]}").lstrip("=+-@")  # block spreadsheet formula injection
        w.writerow([name, p.solved, p.total, round(p.duration_ms / 60000, 1), p.created_at.isoformat()])
    return PlainTextResponse(buf.getvalue(), headers={"Content-Disposition": 'attachment; filename="results.csv"'}, media_type="text/csv")


# ---------- Audit log ----------
@router.get("/audit")
def audit_log(
    q: str = Query("", max_length=60),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    principal: Principal = Depends(admin_reader),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    stmt = select(AuditLog).where(AuditLog.is_demo.is_(principal.is_demo))
    if q:
        stmt = stmt.where(or_(AuditLog.summary.ilike(f"%{q}%"), AuditLog.action.ilike(f"%{q}%"), AuditLog.actor_email.ilike(f"%{q}%")))
    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = db.scalars(stmt.order_by(AuditLog.created_at.desc()).limit(limit).offset(offset)).all()
    return {
        "total": total,
        "items": [
            {
                "id": r.id,
                "when": r.created_at.isoformat(),
                "actor": r.actor_email,
                "action": r.action,
                "target": f"{r.target_type}:{r.target_id}",
                "summary": r.summary,
                "before": r.before,
                "after": r.after,
                "request_id": r.request_id,
            }
            for r in rows
        ],
    }


# ---------- System health (observability) ----------
def _pct(values: list[float], p: float) -> float:
    if not values:
        return 0.0
    values = sorted(values)
    return round(values[min(len(values) - 1, int(len(values) * p))], 1)


@router.get("/system")
def system(principal: Principal = Depends(admin_reader), db: Session = Depends(get_db)) -> dict[str, Any]:
    t0 = datetime.now(UTC)
    db.execute(text("SELECT 1"))
    db_ms = round((datetime.now(UTC) - t0).total_seconds() * 1000, 1)
    day = _since(1)
    metrics = db.execute(
        select(RequestMetric.route, RequestMetric.status, RequestMetric.duration_ms).where(RequestMetric.created_at > day)
    ).all()
    by_route: dict[str, list[float]] = {}
    for route, _, dur in metrics:
        by_route.setdefault(route, []).append(dur)
    slowest = sorted(
        ({"route": r, "requests": len(v), "p50_ms": _pct(v, 0.5), "p95_ms": _pct(v, 0.95)} for r, v in by_route.items()),
        key=lambda x: -x["p95_ms"],
    )[:8]
    total = len(metrics)
    errors_5xx = sum(1 for _, status, _ in metrics if status >= 500)
    vitals_rows = db.execute(select(WebVital.name, WebVital.value).where(WebVital.created_at > _since(7))).all()
    vitals: dict[str, list[float]] = {}
    for name, value in vitals_rows:
        vitals.setdefault(name, []).append(value)
    recent_errors = db.scalars(select(ErrorEvent).order_by(ErrorEvent.last_seen.desc()).limit(10)).all()
    s = get_settings()
    return {
        "status": "ok",
        "release": s.release,
        "env": s.env,
        "db_latency_ms": db_ms,
        "requests_24h": total,
        "error_rate_pct": round(100 * errors_5xx / total, 2) if total else 0,
        "rate_limited_24h": sum(1 for _, status, _ in metrics if status == 429),
        "slowest_routes": slowest,
        "web_vitals_p75": {k: _pct(v, 0.75) for k, v in vitals.items()},
        "recent_errors": [
            {
                "message": e.message,
                "route": e.route,
                "count": e.count,
                "last_seen": e.last_seen.isoformat(),
                "request_id": e.last_request_id,
            }
            for e in recent_errors
        ],
        "integrations": {
            "sentry": bool(s.sentry_dsn),
            "redis": bool(s.redis_url),
            "alerts": bool(s.alert_webhook_url),
        },
    }


# ---------- Security ----------
@router.get("/security")
def security(principal: Principal = Depends(admin_reader), db: Session = Depends(get_db)) -> dict[str, Any]:
    if principal.is_demo:
        now = datetime.now(UTC)
        return {
            "failed_logins_7d": 3,
            "lockouts_7d": 0,
            "events": [
                {
                    "kind": "login_failed",
                    "email": "unknown@example.com",
                    "reason": "invalid token",
                    "when": (now - timedelta(hours=5)).isoformat(),
                },
                {"kind": "login_success", "email": "admin@example.com", "reason": "admin", "when": (now - timedelta(hours=7)).isoformat()},
            ],
            "sessions": [
                {
                    "id": "demo",
                    "email": "admin@example.com",
                    "role": "admin",
                    "last_seen_at": now.isoformat(),
                    "user_agent": "Chrome on macOS",
                }
            ],
            "sample": True,
        }
    week = _since(7)
    counts = dict(db.execute(select(AuthEvent.kind, func.count()).where(AuthEvent.created_at > week).group_by(AuthEvent.kind)).all())
    events = db.scalars(select(AuthEvent).order_by(AuthEvent.created_at.desc()).limit(30)).all()
    sessions = db.scalars(
        select(UserSession)
        .where(UserSession.revoked_at.is_(None), UserSession.expires_at > func.now(), UserSession.role != "demo")
        .options(selectinload(UserSession.user))
        .order_by(UserSession.last_seen_at.desc())
        .limit(50)
    ).all()
    return {
        "failed_logins_7d": counts.get("login_failed", 0),
        "lockouts_7d": counts.get("lockout", 0),
        "events": [{"kind": e.kind, "email": e.email, "reason": e.reason, "when": e.created_at.isoformat()} for e in events],
        "sessions": [
            {
                "id": str(s.id),
                "email": s.user.email if s.user else "",
                "role": s.role,
                "last_seen_at": s.last_seen_at.isoformat(),
                "user_agent": s.user_agent,
            }
            for s in sessions
        ],
        "sample": False,
    }


@router.delete("/sessions/{session_id}", status_code=204)
def revoke_session(
    session_id: uuid.UUID, request: Request, principal: Principal = Depends(admin_writer), db: Session = Depends(get_db)
) -> None:
    sess = db.get(UserSession, session_id)
    if not sess:
        raise HTTPException(404, "Session not found.")
    sess.revoked_at = datetime.now(UTC)
    audit(db, request, principal, "session.revoke", "session", str(session_id), "Signed out a session")
    db.commit()


# ---------- Site settings ----------
@router.get("/settings")
def get_site_settings(principal: Principal = Depends(admin_reader), db: Session = Depends(get_db)) -> dict[str, Any]:
    return site_settings.get_all(db)


@router.put("/settings")
def put_site_settings(
    body: SiteSettingsIn, request: Request, principal: Principal = Depends(admin_writer), db: Session = Depends(get_db)
) -> dict[str, Any]:
    before = site_settings.get_all(db)
    site_settings.set_all(db, body.model_dump(), principal.email)
    audit(db, request, principal, "settings.update", "settings", "site", "Changed site settings", before, body.model_dump())
    db.commit()
    return site_settings.get_all(db)
