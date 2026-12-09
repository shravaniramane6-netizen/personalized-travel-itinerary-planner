"""API tests.

They run in sample mode (no Gemini key) and against SQLite, so `pytest` works
on a clean clone with no accounts. The Gemini call path is covered by a unit
test of the prompt builder plus the JSON extractor.
"""
import os
import sys
import tempfile
from pathlib import Path

os.environ.setdefault("GEMINI_API_KEY", "")
os.environ["DATABASE_PATH"] = str(Path(tempfile.mkdtemp()) / "test.sqlite3")

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi.testclient import TestClient  # noqa: E402

from app import gemini  # noqa: E402
from app.main import app  # noqa: E402

client = TestClient(app)

_counter = {"n": 0}


def _signup(name="Test User"):
    """Register a fresh account and return auth headers for it."""
    _counter["n"] += 1
    email = f"user{_counter['n']}@example.com"
    response = client.post(
        "/api/auth/signup",
        json={"name": name, "email": email, "password": "correct horse battery"},
    )
    assert response.status_code == 201, response.text
    return {"Authorization": f"Bearer {response.json()['token']}"}


def _post_trip(headers, **overrides):
    return client.post("/api/trips", json=_prefs(**overrides), headers=headers)


def _prefs(**overrides):
    payload = {
        "destination": "Kyoto, Japan",
        "start_date": "2026-12-20",
        "end_date": "2026-12-22",
        "budget_total": 60000,
        "currency": "INR",
        "interests": ["food", "temples"],
        "pace": "balanced",
        "budget_band": "mid",
        "scope": "solo",
        "travelers": 1,
    }
    payload.update(overrides)
    return payload


def test_health_reports_sample_mode():
    body = client.get("/health").json()
    assert body["status"] == "ok"
    assert body["gemini"] == "sample-mode"
    assert body["storage"] == "sqlite"


def test_suggest_returns_ranked_destinations():
    response = client.get(
        "/api/destinations/suggest",
        params={"interests": ["food", "temples"], "budget_total": 60000, "days": 3},
    )
    assert response.status_code == 200
    body = response.json()
    assert len(body) == 4
    assert body[0]["score"] >= body[-1]["score"]


def test_create_trip_builds_day_per_date():
    response = _post_trip(_signup())
    assert response.status_code == 201, response.text
    trip = response.json()
    assert len(trip["itinerary"]["days"]) == 3
    assert trip["itinerary"]["days"][0]["date"] == "2026-12-20"
    assert trip["itinerary"]["total_estimated_cost"] <= 60000


def test_trip_crud_and_regenerate_day():
    headers = _signup()
    trip = _post_trip(headers).json()
    trip_id = trip["id"]

    listed = client.get("/api/trips", headers=headers).json()
    assert any(item["id"] == trip_id for item in listed)

    patched = client.patch(f"/api/trips/{trip_id}", json={"notes": "vegetarian only"}, headers=headers).json()
    assert patched["id"] == trip_id

    regenerated = client.post(f"/api/trips/{trip_id}/regenerate-day", json={"day": 2}, headers=headers).json()
    assert regenerated["itinerary"]["days"][1]["day"] == 2
    assert regenerated["itinerary"]["days"][1]["activities"]

    bad = client.post(f"/api/trips/{trip_id}/regenerate-day", json={"day": 99}, headers=headers)
    assert bad.status_code == 400

    assert client.delete(f"/api/trips/{trip_id}", headers=headers).status_code == 200
    assert client.get(f"/api/trips/{trip_id}", headers=headers).status_code == 404


def test_share_and_export():
    headers = _signup()
    trip = _post_trip(headers).json()
    trip_id = trip["id"]

    share = client.post(f"/api/trips/{trip_id}/share", headers=headers).json()
    assert share["share_token"]

    public = client.get(f"/api/share/{share['share_token']}")
    assert public.status_code == 200
    assert public.json()["id"] == trip_id

    markdown = client.get(f"/api/trips/{trip_id}/export", params={"format": "markdown"}, headers=headers)
    assert markdown.status_code == 200
    assert "## Day 1" in markdown.text

    as_json = client.get(f"/api/trips/{trip_id}/export", params={"format": "json"}, headers=headers).json()
    assert len(as_json["days"]) == 3

    shared_md = client.get(f"/api/share/{share['share_token']}/export", params={"format": "markdown"})
    assert shared_md.status_code == 200
    assert "## Day 1" in shared_md.text


def test_validation_rejects_backwards_dates():
    response = _post_trip(_signup(), start_date="2026-12-22", end_date="2026-12-20")
    assert response.status_code == 422


def test_prompt_mentions_budget_and_pace():
    from app.models import TripPreferences

    prefs = TripPreferences(**_prefs())
    prompt = gemini.build_prompt(prefs)
    assert "60000" in prompt
    assert "balanced" in prompt
    assert "JSON only" in prompt


def test_extract_json_handles_fenced_output():
    raw = '```json\n{"title": "x", "days": []}\n```'
    assert gemini._extract_json(raw)["title"] == "x"


def test_trip_routes_require_a_token():
    assert client.get("/api/trips").status_code == 401
    assert client.post("/api/trips", json=_prefs()).status_code == 401
    assert client.get("/api/trips/whatever").status_code == 401


def test_signup_rejects_duplicate_email_and_bad_input():
    assert _signup()["Authorization"]
    duplicate = client.post(
        "/api/auth/signup",
        json={"name": "Someone Else", "email": "user1@example.com", "password": "correct horse battery"},
    )
    assert duplicate.status_code == 409
    assert (
        client.post(
            "/api/auth/signup", json={"name": "X", "email": "nope", "password": "correct horse battery"}
        ).status_code
        == 422
    )
    assert (
        client.post("/api/auth/signup", json={"name": "X", "email": "x@example.com", "password": "short"}).status_code
        == 422
    )


def test_login_returns_a_working_token():
    email = f"login{_counter['n']}@example.com"
    assert (
        client.post(
            "/api/auth/signup", json={"name": "Login User", "email": email, "password": "correct horse battery"}
        ).status_code
        == 201
    )
    assert client.post("/api/auth/login", json={"email": email, "password": "nope"}).status_code == 401
    ok = client.post("/api/auth/login", json={"email": email, "password": "correct horse battery"})
    assert ok.status_code == 200
    headers = {"Authorization": f"Bearer {ok.json()['token']}"}
    me = client.get("/api/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["email"] == email


def test_password_is_never_stored_in_the_clear():
    from app.db import get_store

    email = f"hash{_counter['n']}@example.com"
    created = client.post(
        "/api/auth/signup", json={"name": "Hash Check", "email": email, "password": "correct horse battery"}
    ).json()
    row = get_store().get_user_by_email(email)
    assert row is not None
    assert "correct horse battery" not in row["password_hash"]
    assert row["password_hash"].startswith("pbkdf2_sha256$")
    assert created["user"]["id"] == row["id"]
    assert "password_hash" not in created["user"]


def test_one_user_cannot_see_or_touch_another_users_trips():
    alice = _signup("Alice")
    bob = _signup("Bob")

    alice_trip = _post_trip(alice, destination="Jaipur, India").json()
    bob_trip = _post_trip(bob, destination="Kyoto, Japan").json()

    alice_list = [t["id"] for t in client.get("/api/trips", headers=alice).json()]
    bob_list = [t["id"] for t in client.get("/api/trips", headers=bob).json()]
    assert alice_trip["id"] in alice_list and alice_trip["id"] not in bob_list
    assert bob_trip["id"] in bob_list and bob_trip["id"] not in alice_list

    assert client.get(f"/api/trips/{alice_trip['id']}", headers=bob).status_code == 404
    assert client.patch(f"/api/trips/{alice_trip['id']}", json={"notes": "hi"}, headers=bob).status_code == 404
    assert client.delete(f"/api/trips/{alice_trip['id']}", headers=bob).status_code == 404
    assert (
        client.post(f"/api/trips/{alice_trip['id']}/regenerate-day", json={"day": 1}, headers=bob).status_code == 404
    )
    assert client.get(f"/api/trips/{alice_trip['id']}/export", headers=bob).status_code == 404
    assert client.get(f"/api/trips/{alice_trip['id']}", headers=alice).status_code == 200
