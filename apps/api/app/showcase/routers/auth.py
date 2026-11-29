"""Sign-in, sign-out and session management.

- Google sign-in: verifies the Google ID token on the server. Emails in ADMIN_EMAILS become
  admins; everyone else becomes a teacher.
- Demo: a read-only admin session with sample data, for reviewers.
- Dev login: local development and automated tests only; refused in production.
"""

from datetime import UTC, datetime, timedelta
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ...config import get_settings
from ...db import get_db
from ...models import AuthEvent, User, UserSession
from ...schemas import DevLoginIn, GoogleLoginIn
from ...security.deps import current_principal, require_roles
from ...security.net import ip_hash
from ...security.ratelimit import rate_limit
from ...security.sessions import Principal, clear_cookie, create_session, revoke, revoke_all_for_user
from ...services.alerts import send_alert

router = APIRouter(prefix="/auth", tags=["auth"])


def _record(db: Session, request: Request, kind: str, email: str = "", reason: str = "") -> None:
    db.add(AuthEvent(kind=kind, email=email[:320], reason=reason[:200], ip_hash=ip_hash(request)))
    db.commit()


def _check_lockout(db: Session, request: Request) -> None:
    s = get_settings()
    since = datetime.now(UTC) - timedelta(minutes=s.login_fail_window_minutes)
    fails = (
        db.scalar(
            select(func.count()).where(
                AuthEvent.kind == "login_failed", AuthEvent.ip_hash == ip_hash(request), AuthEvent.created_at > since
            )
        )
        or 0
    )
    if fails >= s.login_fail_limit:
        _record(db, request, "lockout", reason=f"{fails} failed attempts")
        send_alert("Sign-in lockout", f"{fails} failed sign-ins from one address in {s.login_fail_window_minutes} min")
        raise HTTPException(429, "Too many failed sign-ins. Try again in 15 minutes.")


def _upsert_user(db: Session, email: str, name: str = "", picture: str = "") -> User:
    s = get_settings()
    email = email.lower()
    role = "admin" if email in s.admin_emails else "teacher"
    user = db.scalar(select(User).where(User.email == email))
    if not user:
        user = User(email=email, name=name, avatar_url=picture, role=role)
        db.add(user)
    else:
        user.role = role  # ADMIN_EMAILS is the source of truth, re-checked on every sign-in
        user.name = name or user.name
        user.avatar_url = picture or user.avatar_url
    if user.disabled:
        raise HTTPException(403, "This account is turned off.")
    user.last_login_at = datetime.now(UTC)
    db.commit()
    return user


def _me(principal: Principal) -> dict[str, Any]:
    u = principal.user
    return {
        "role": principal.role,
        "user": {"email": u.email, "name": u.name, "avatar_url": u.avatar_url} if u else None,
    }


@router.post("/google", dependencies=[Depends(rate_limit("login", 20, 900))])
def google_login(body: GoogleLoginIn, request: Request, response: Response, db: Session = Depends(get_db)) -> dict[str, Any]:
    _check_lockout(db, request)
    s = get_settings()
    if not s.auth_enabled or not s.google_client_id:
        raise HTTPException(404, "Sign-in is turned off on this site. Try the demos instead.")
    try:
        from google.auth.transport import requests as google_requests
        from google.oauth2 import id_token

        info = id_token.verify_oauth2_token(body.credential, google_requests.Request(), s.google_client_id)
    except ValueError as exc:
        _record(db, request, "login_failed", reason=f"invalid token: {exc}"[:200])
        raise HTTPException(401, "Google sign-in failed. Try again.") from exc
    if not info.get("email_verified"):
        _record(db, request, "login_failed", email=info.get("email", ""), reason="email not verified")
        raise HTTPException(401, "Your Google email isn't verified.")
    user = _upsert_user(db, info["email"], info.get("name", ""), info.get("picture", ""))
    sess = create_session(db, request, response, user.role, user)
    _record(db, request, "login_success", email=user.email, reason=user.role)
    return _me(Principal(role=sess.role, session_id=sess.id, user=user))


@router.post("/demo", dependencies=[Depends(rate_limit("demo", 30, 3600))])
def demo_login(request: Request, response: Response, db: Session = Depends(get_db)) -> dict[str, Any]:
    if not get_settings().demo_enabled:
        raise HTTPException(404, "Demo mode is off.")
    sess = create_session(db, request, response, "demo", None)
    _record(db, request, "demo_login")
    return _me(Principal(role="demo", session_id=sess.id))


@router.post("/dev-login", include_in_schema=False)
def dev_login(body: DevLoginIn, request: Request, response: Response, db: Session = Depends(get_db)) -> dict[str, Any]:
    s = get_settings()
    if not s.dev_login_allowed:
        raise HTTPException(404, "Not found")
    if body.role == "admin" and body.email.lower() not in s.admin_emails:
        _record(db, request, "login_failed", email=body.email, reason="not an admin email")
        raise HTTPException(403, "That email isn't an admin.")
    user = _upsert_user(db, body.email)
    sess = create_session(db, request, response, user.role, user)
    _record(db, request, "login_success", email=user.email, reason=f"dev:{user.role}")
    return _me(Principal(role=sess.role, session_id=sess.id, user=user))


@router.post("/logout")
def logout(
    request: Request, response: Response, principal: Principal = Depends(current_principal), db: Session = Depends(get_db)
) -> dict[str, bool]:
    if principal.session_id:
        revoke(db, principal.session_id)
        _record(db, request, "logout", email=principal.email)
    clear_cookie(response)
    return {"ok": True}


@router.get("/me")
def me(principal: Principal = Depends(current_principal)) -> dict[str, Any]:
    return _me(principal)


@router.get("/sessions")
def my_sessions(principal: Principal = Depends(require_roles("teacher", "admin")), db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    assert principal.user
    rows = db.scalars(
        select(UserSession)
        .where(UserSession.user_id == principal.user.id, UserSession.revoked_at.is_(None), UserSession.expires_at > func.now())
        .order_by(UserSession.last_seen_at.desc())
    ).all()
    return [
        {
            "id": str(r.id),
            "current": r.id == principal.session_id,
            "user_agent": r.user_agent,
            "created_at": r.created_at.isoformat(),
            "last_seen_at": r.last_seen_at.isoformat(),
        }
        for r in rows
    ]


@router.post("/sessions/revoke-all")
def revoke_all(
    response: Response, principal: Principal = Depends(require_roles("teacher", "admin")), db: Session = Depends(get_db)
) -> dict[str, int]:
    assert principal.user
    count = revoke_all_for_user(db, principal.user.id)
    clear_cookie(response)
    return {"revoked": count}
