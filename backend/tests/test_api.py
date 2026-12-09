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
    response = client.post("/api/trips", json=_prefs())
    assert response.status_code == 201, response.text
    trip = response.json()
    assert len(trip["itinerary"]["days"]) == 3
    assert trip["itinerary"]["days"][0]["date"] == "2026-12-20"
    assert trip["itinerary"]["total_estimated_cost"] <= 60000


def test_trip_crud_and_regenerate_day():
    trip = client.post("/api/trips", json=_prefs()).json()
    trip_id = trip["id"]

    listed = client.get("/api/trips").json()
    assert any(item["id"] == trip_id for item in listed)

    patched = client.patch(f"/api/trips/{trip_id}", json={"notes": "vegetarian only"}).json()
    assert patched["id"] == trip_id

    regenerated = client.post(f"/api/trips/{trip_id}/regenerate-day", json={"day": 2}).json()
    assert regenerated["itinerary"]["days"][1]["day"] == 2
    assert regenerated["itinerary"]["days"][1]["activities"]

    bad = client.post(f"/api/trips/{trip_id}/regenerate-day", json={"day": 99})
    assert bad.status_code == 400

    assert client.delete(f"/api/trips/{trip_id}").status_code == 200
    assert client.get(f"/api/trips/{trip_id}").status_code == 404


def test_share_and_export():
    trip = client.post("/api/trips", json=_prefs()).json()
    trip_id = trip["id"]

    share = client.post(f"/api/trips/{trip_id}/share").json()
    assert share["share_token"]

    public = client.get(f"/api/share/{share['share_token']}")
    assert public.status_code == 200
    assert public.json()["id"] == trip_id

    markdown = client.get(f"/api/trips/{trip_id}/export", params={"format": "markdown"})
    assert markdown.status_code == 200
    assert "## Day 1" in markdown.text

    as_json = client.get(f"/api/trips/{trip_id}/export", params={"format": "json"}).json()
    assert len(as_json["days"]) == 3


def test_validation_rejects_backwards_dates():
    response = client.post("/api/trips", json=_prefs(start_date="2026-12-22", end_date="2026-12-20"))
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
