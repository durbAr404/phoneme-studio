"""Security behaviour: these are the tests to point at in an interview."""

from datetime import UTC, datetime

import pytest

from app.db import SessionLocal
from app.models import AuthEvent
from app.security.net import hash_value
from tests.conftest import WORDLE, login


@pytest.mark.parametrize("path", ["/admin/overview", "/admin/activities", "/admin/audit", "/admin/system", "/admin/security"])
def test_admin_reads_need_sign_in(client, path):
    assert client.get(path).status_code == 401


def test_teacher_cannot_use_admin(teacher):
    assert teacher.get("/admin/overview").status_code == 403
    assert teacher.post("/admin/words", json={"english": "nope", "phonemes": ["n"]}).status_code == 403


def test_demo_reads_but_never_writes(demo):
    assert demo.get("/admin/overview").status_code == 200
    acts = demo.get("/admin/activities").json()
    assert acts, "demo should see sample activities"
    act_id = acts[0]["id"]
    for method, path, body in [
        ("post", "/admin/words", {"english": "demo", "phonemes": ["d"]}),
        ("patch", f"/admin/activities/{act_id}", {"title": "Hacked"}),
        ("delete", f"/admin/activities/{act_id}", None),
        ("put", "/admin/settings", {"daily_enabled": False}),
    ]:
        r = getattr(demo, method)(path, json=body) if body is not None else getattr(demo, method)(path)
        assert r.status_code == 403, (method, path)
        assert r.json()["detail"] == "Demo mode is read-only."


def test_demo_never_sees_real_data(admin, client):
    created = admin.post("/admin/activities", json={**WORDLE, "title": "Real only"}).json()
    admin.post("/auth/logout")
    client.post("/auth/demo")
    titles = [a["title"] for a in client.get("/admin/activities").json()]
    assert "Real only" not in titles
    assert client.get(f"/admin/activities/{created['id']}").status_code == 404


def test_session_cookie_flags(client):
    r = client.post("/auth/dev-login", json={"email": "t2@example.com"})
    cookie = r.headers["set-cookie"].lower()
    assert "httponly" in cookie and "samesite=lax" in cookie and "path=/" in cookie


def test_logout_revokes_session(client):
    login(client, "t3@example.com")
    token = client.cookies.get("ps_session")
    client.post("/auth/logout")
    client.cookies.set("ps_session", token)  # replaying the old cookie must not work
    assert client.get("/auth/me").json()["role"] == "visitor"


def test_revoke_all_sessions(client):
    login(client, "t4@example.com")
    assert client.post("/auth/sessions/revoke-all").json()["revoked"] >= 1
    assert client.get("/auth/me").json()["role"] == "visitor"


def test_only_listed_emails_become_admin(client):
    assert client.post("/auth/dev-login", json={"email": "sneaky@example.com", "role": "admin"}).status_code == 403


def test_dev_login_refused_in_production(client, monkeypatch):
    from app.config import get_settings

    monkeypatch.setattr(get_settings(), "env", "production")
    assert client.post("/auth/dev-login", json={"email": "admin@example.com", "role": "admin"}).status_code == 404


def test_lockout_after_repeated_failures(client):
    ip = hash_value("testclient")
    with SessionLocal() as db:
        db.add_all([AuthEvent(kind="login_failed", ip_hash=ip, created_at=datetime.now(UTC)) for _ in range(8)])
        db.commit()
    r = client.post("/auth/google", json={"credential": "x" * 40})
    assert r.status_code == 429
    with SessionLocal() as db:
        db.query(AuthEvent).filter(AuthEvent.ip_hash == ip).delete()
        db.commit()


def test_teachers_are_isolated(client):
    login(client, "alice@example.com")
    act = client.post("/me/activities", json=WORDLE).json()
    client.post("/auth/logout")
    login(client, "bob@example.com")
    assert client.patch(f"/me/activities/{act['id']}", json={"title": "Mine now"}).status_code == 404
    assert client.delete(f"/me/activities/{act['id']}").status_code == 404
    assert all(a["id"] != act["id"] for a in client.get("/me/activities").json())


def test_csv_export_blocks_formula_injection(admin):
    act = admin.get("/admin/activities").json()[0]
    from app.models import Play

    with SessionLocal() as db:
        db.add(Play(activity_id=act["id"], player_id="attacker123", nickname="=HYPERLINK(1)", solved=1, total=2, duration_ms=1000))
        db.commit()
    body = admin.get(f"/admin/results.csv?activity_id={act['id']}").text
    assert "=HYPERLINK" not in body
