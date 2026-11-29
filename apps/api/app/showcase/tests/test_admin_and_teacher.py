from tests.conftest import CSRF, WORDLE


def test_teacher_import_and_results(teacher):
    assert teacher.post("/me/activities/import", json={"activities": [WORDLE, {**WORDLE, "title": "Second"}]}).json()["imported"] == 2
    acts = teacher.get("/me/activities").json()
    sid = teacher.post("/shares", json={**WORDLE, "activity_id": acts[0]["id"]}).json()["id"]
    teacher.post(
        "/plays",
        json={
            "share_id": sid,
            "player_id": "kid-0000001",
            "nickname": "Mia",
            "solved": 1,
            "total": 2,
            "duration_ms": 120000,
            "per_word": [{"english": "thin", "solved": True, "guesses": 2}, {"english": "ship", "solved": False, "guesses": 5}],
        },
    )
    res = teacher.get("/me/results").json()
    assert res["plays"] >= 1 and res["players"][0]["name"] == "Mia"
    assert res["hardest"][0]["english"] == "ship"


def test_admin_activity_lifecycle_is_versioned_and_audited(admin):
    act = admin.post("/admin/activities", json=WORDLE).json()
    admin.patch(f"/admin/activities/{act['id']}", json={"title": "Renamed", "is_published": True})
    versions = admin.get(f"/admin/activities/{act['id']}/versions").json()
    assert [v["version"] for v in versions] == [2, 1]
    restored = admin.post(f"/admin/activities/{act['id']}/restore/1").json()
    assert restored["title"] == "Test game" and restored["version"] == 3
    log = admin.get("/admin/audit", params={"q": "activity"}).json()["items"]
    assert {"activity.create", "activity.update", "activity.restore"} <= {e["action"] for e in log}


def test_admin_word_import_reports_bad_rows(admin):
    csv_text = "english,sounds\nglimpse,g l ɪ m p s\nbroken,b Q\n"
    r = admin.post("/admin/words/import", content=csv_text, headers={**CSRF, "Content-Type": "text/plain"}).json()
    assert r["added"] == 1 and r["errors"][0]["line"] == 3


def test_suggestion_approval_adds_word(teacher, client):
    sid = teacher.post("/me/suggestions", json={"english": "wobble", "phonemes": ["w", "ɔ", "b", "ə", "l"]}).json()["id"]
    teacher.post("/auth/logout")
    client.post("/auth/dev-login", json={"email": "admin@example.com", "role": "admin"})
    assert client.post(f"/admin/suggestions/{sid}/approve").json()["status"] == "approved"
    assert client.get("/words", params={"q": "wobble"}).json()["total"] == 1


def test_site_settings_turn_features_off(admin, client):
    admin.put("/admin/settings", json={"daily_enabled": False, "classroom_enabled": True, "maintenance_message": "Back soon"})
    assert client.get("/public/config").json()["maintenance_message"] == "Back soon"
    assert client.get("/daily").status_code == 404
    admin.put("/admin/settings", json={"daily_enabled": True, "classroom_enabled": True, "maintenance_message": ""})


def test_system_page_reports_metrics(admin):
    admin.post("/telemetry/vitals", json={"name": "LCP", "value": 1800, "page": "/"})
    data = admin.get("/admin/system").json()
    assert data["status"] == "ok" and data["requests_24h"] > 0
    assert "LCP" in data["web_vitals_p75"]


def test_teacher_demo_is_public_sample_data(client):
    r = client.get("/demo/teacher").json()
    assert r["activities"] and r["results"]["plays"] > 0


def test_google_sign_in_is_off_on_the_public_site(client):
    assert client.post("/auth/google", json={"credential": "x" * 40}).status_code == 404
    assert client.get("/public/config").json()["auth_enabled"] is False


def test_teacher_demo_games_open_but_plays_are_not_stored(client):
    demo = client.get("/demo/teacher").json()
    aid = demo["activities"][0]["id"]
    assert client.get(f"/activities/{aid}").status_code == 200
    gallery_ids = {a["id"] for a in client.get("/gallery").json()}
    assert aid not in gallery_ids
    before = client.get("/demo/teacher").json()["results"]["plays"]
    play = {"activity_id": aid, "player_id": "p-test-1234", "solved": 1, "total": 2, "duration_ms": 1000, "per_word": []}
    r = client.post("/plays", json=play, headers={"X-Requested-With": "phonemestudio"})
    assert r.status_code == 201
    assert client.get("/demo/teacher").json()["results"]["plays"] == before
