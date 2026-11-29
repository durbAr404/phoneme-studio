"""Signed-in teachers: their own activities (synced across devices) and their students' results.

Every query is filtered by owner_id, so a teacher can never read or change another teacher's data.
"""

import uuid
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import Field
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from ...db import get_db
from ...models import Activity, Play, Share, WordSuggestion
from ...schemas import ActivityIn, ActivityPatch, StrictModel, SuggestionIn
from ...security.deps import teacher_or_admin
from ...security.ratelimit import rate_limit
from ...security.sessions import Principal
from ...serializers import activity_out

router = APIRouter(prefix="/me", tags=["teacher"])


class ImportIn(StrictModel):
    activities: list[ActivityIn] = Field(max_length=50)


def _owned(db: Session, principal: Principal, activity_id: uuid.UUID) -> Activity:
    assert principal.user
    act = db.get(Activity, activity_id)
    if not act or act.owner_id != principal.user.id or act.deleted_at:
        raise HTTPException(404, "Activity not found.")
    return act


@router.get("/activities")
def list_mine(principal: Principal = Depends(teacher_or_admin), db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    assert principal.user
    rows = db.scalars(
        select(Activity)
        .where(Activity.owner_id == principal.user.id, Activity.deleted_at.is_(None), Activity.is_official.is_(False))
        .order_by(Activity.updated_at.desc())
    ).all()
    return [activity_out(a) for a in rows]


def _create(db: Session, principal: Principal, body: ActivityIn) -> Activity:
    assert principal.user
    act = Activity(
        kind=body.kind,
        title=body.title,
        instructions=body.instructions,
        settings=body.settings.model_dump(),
        words=[w.model_dump() for w in body.words],
        owner_id=principal.user.id,
    )
    db.add(act)
    return act


@router.post("/activities", status_code=201, dependencies=[Depends(rate_limit("me_write", 200, 3600))])
def create_mine(body: ActivityIn, principal: Principal = Depends(teacher_or_admin), db: Session = Depends(get_db)) -> dict[str, Any]:
    act = _create(db, principal, body)
    db.commit()
    return activity_out(act)


@router.post("/activities/import", dependencies=[Depends(rate_limit("me_import", 10, 3600))])
def import_local(body: ImportIn, principal: Principal = Depends(teacher_or_admin), db: Session = Depends(get_db)) -> dict[str, int]:
    """Move games saved in the browser into the teacher's account on first sign-in."""
    for item in body.activities:
        _create(db, principal, item)
    db.commit()
    return {"imported": len(body.activities)}


@router.patch("/activities/{activity_id}", dependencies=[Depends(rate_limit("me_write", 200, 3600))])
def update_mine(
    activity_id: uuid.UUID, body: ActivityPatch, principal: Principal = Depends(teacher_or_admin), db: Session = Depends(get_db)
) -> dict[str, Any]:
    act = _owned(db, principal, activity_id)
    data = body.model_dump(exclude_unset=True, exclude={"is_published", "is_featured"})
    if "settings" in data and body.settings:
        data["settings"] = body.settings.model_dump()
    if "words" in data and body.words:
        data["words"] = [w.model_dump() for w in body.words]
    for key, value in data.items():
        setattr(act, key, value)
    act.version += 1
    db.commit()
    return activity_out(act)


@router.delete("/activities/{activity_id}", status_code=204)
def delete_mine(activity_id: uuid.UUID, principal: Principal = Depends(teacher_or_admin), db: Session = Depends(get_db)) -> None:
    from datetime import UTC, datetime

    act = _owned(db, principal, activity_id)
    act.deleted_at = datetime.now(UTC)
    db.commit()


@router.get("/results")
def my_results(
    request: Request, activity_id: uuid.UUID | None = None, principal: Principal = Depends(teacher_or_admin), db: Session = Depends(get_db)
) -> dict[str, Any]:
    assert principal.user
    share_ids = select(Share.id).where(Share.owner_id == principal.user.id)
    if activity_id:
        _owned(db, principal, activity_id)
        share_ids = share_ids.where(Share.activity_id == activity_id)
    plays = db.scalars(select(Play).where(or_(Play.share_id.in_(share_ids))).order_by(Play.created_at.desc()).limit(500)).all()
    return summarise_plays(plays)


def summarise_plays(plays: list[Play] | Any) -> dict[str, Any]:
    plays = list(plays)
    words: dict[str, list[bool]] = {}
    for p in plays:
        for w in p.per_word:
            words.setdefault(w["english"], []).append(bool(w["solved"]))
    hardest = sorted(
        ({"english": k, "solved_pct": round(100 * sum(v) / len(v)), "attempts": len(v)} for k, v in words.items()),
        key=lambda x: x["solved_pct"],
    )[:8]
    finished = [p for p in plays if p.total]
    return {
        "plays": len(plays),
        "avg_solved_pct": round(100 * sum(p.solved / p.total for p in finished) / len(finished)) if finished else 0,
        "avg_minutes": round(sum(p.duration_ms for p in plays) / len(plays) / 60000, 1) if plays else 0,
        "hardest": hardest,
        "players": [
            {
                "name": p.nickname or f"Player {p.player_id[-3:]}",
                "solved": p.solved,
                "total": p.total,
                "minutes": round(p.duration_ms / 60000, 1),
                "when": p.created_at.isoformat(),
            }
            for p in plays[:100]
        ],
    }


@router.post("/suggestions", status_code=201, dependencies=[Depends(rate_limit("suggest", 30, 3600))])
def suggest_for_library(
    body: SuggestionIn, principal: Principal = Depends(teacher_or_admin), db: Session = Depends(get_db)
) -> dict[str, int]:
    """A teacher suggests a new word for everyone's library. Admins review it first."""
    assert principal.user
    row = WordSuggestion(english=body.english.lower(), phonemes=body.phonemes, source="teacher", created_by=principal.user.id)
    db.add(row)
    db.commit()
    return {"id": row.id}
