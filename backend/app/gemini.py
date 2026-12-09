"""Gemini integration.

Why the REST API and not an SDK: the free tier is reached with one HTTPS call,
it keeps the Render image small, and there is no SDK version to chase.

Prompt engineering is deliberately split in two stages (see build_prompt):
1. structure the traveller's raw preferences into a compact brief
2. ask for a strict JSON itinerary against that brief
That two-stage shape is what makes regeneration of a single day cheap.
"""
from __future__ import annotations

import json
import re
from datetime import timedelta
from typing import Any, Optional

import httpx

from .config import settings
from .models import Activity, DayPlan, Itinerary, TripPreferences

ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"

ITINERARY_SCHEMA = {
    "title": "string",
    "summary": "string",
    "days": [
        {
            "day": 1,
            "theme": "string",
            "activities": [
                {
                    "title": "string",
                    "kind": "attraction|food|transport|stay|experience|rest",
                    "start_time": "HH:MM",
                    "duration_minutes": 90,
                    "area": "string",
                    "estimated_cost": 0,
                    "notes": "string",
                }
            ],
        }
    ],
    "tips": ["string"],
}

PACING = {
    "relaxed": "3 to 4 activities per day, long meals, no early starts before 09:30",
    "balanced": "4 to 5 activities per day, one anchor sight plus food and a walk",
    "packed": "6 to 7 activities per day, tight transitions, early starts",
}


def build_prompt(prefs: TripPreferences) -> str:
    """Stage 1+2 in one request: a structured brief followed by strict output rules."""
    interests = ", ".join(prefs.interests) if prefs.interests else "general sightseeing"
    notes = f"\nExtra notes from the traveller: {prefs.notes}" if prefs.notes else ""
    return f"""You are an expert local travel planner. Build a day-by-day itinerary.

TRIP BRIEF
- Destination: {prefs.destination}
- Dates: {prefs.start_date} to {prefs.end_date} ({prefs.nights + 1} days)
- Travellers: {prefs.travelers} ({prefs.scope})
- Total budget: {prefs.budget_total} {prefs.currency} for the whole trip
- Budget band: {prefs.budget_band}
- Interests: {interests}
- Pace: {prefs.pace} - {PACING[prefs.pace]}{notes}

RULES
1. Exactly {prefs.nights + 1} day objects, day numbers starting at 1.
2. Group each day's activities by neighbourhood so travel time stays short; put the area name in "area".
3. Costs must add up to less than {prefs.budget_total} {prefs.currency} across the whole trip, excluding flights unless stated.
4. Use 24-hour HH:MM local times and realistic durations. Do not overlap activities.
5. Prefer places that match the interests. Mark food stops as kind "food".
6. No invented landmark names: if unsure of a specific venue, describe the type of place instead.
7. Reply with JSON only, no markdown fence, matching this shape:
{json.dumps(ITINERARY_SCHEMA, indent=2)}
"""


def _extract_json(text: str) -> dict[str, Any]:
    text = text.strip()
    fence = re.search(r"```(?:json)?\s*(.*?)```", text, re.S)
    if fence:
        text = fence.group(1).strip()
    start = text.find("{")
    end = text.rfind("}")
    if start == -1 or end == -1:
        raise ValueError("model reply contained no JSON object")
    return json.loads(text[start : end + 1])


async def _call_gemini(prompt: str, temperature: float = 0.7) -> str:
    url = ENDPOINT.format(model=settings.gemini_model)
    payload = {
        "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": temperature, "responseMimeType": "application/json"},
    }
    async with httpx.AsyncClient(timeout=60) as client:
        r = await client.post(url, headers={"x-goog-api-key": settings.gemini_api_key}, json=payload)
        r.raise_for_status()
        data = r.json()
    try:
        return data["candidates"][0]["content"]["parts"][0]["text"]
    except (KeyError, IndexError) as exc:  # pragma: no cover - defensive
        raise ValueError(f"unexpected Gemini response shape: {data}") from exc


def _to_itinerary(raw: dict[str, Any], prefs: TripPreferences, generated_by: str) -> Itinerary:
    days: list[DayPlan] = []
    for index, day in enumerate(raw.get("days", [])):
        activities = []
        for item in day.get("activities", []):
            try:
                activities.append(Activity(**item))
            except Exception:
                activities.append(Activity(title=str(item.get("title", "Activity"))))
        days.append(
            DayPlan(
                day=int(day.get("day", index + 1)),
                date=prefs.start_date + timedelta(days=index),
                theme=day.get("theme", ""),
                activities=activities,
            )
        )
    return Itinerary(
        title=raw.get("title") or f"{prefs.destination} itinerary",
        summary=raw.get("summary", ""),
        days=days,
        currency=prefs.currency,
        tips=raw.get("tips", []),
        generated_by=generated_by,
    )


def sample_itinerary(prefs: TripPreferences) -> Itinerary:
    """Deterministic fallback so the app and the tests work without an API key.

    It is clearly labelled in the UI as a sample, never passed off as AI output.
    """
    templates = [
        ("Arrival and orientation", [("Neighbourhood walk", "attraction", "10:00", 90), ("Local lunch", "food", "13:00", 60)]),
        ("Signature sights", [("Main landmark", "attraction", "09:30", 150), ("Cafe stop", "food", "13:30", 45), ("Museum", "attraction", "15:30", 120)]),
        ("Food and markets", [("Market breakfast", "food", "09:00", 60), ("Old town walk", "attraction", "11:00", 120), ("Dinner spot", "food", "19:30", 90)]),
        ("Day trip or nature", [("Day trip", "experience", "08:30", 300), ("Rest", "rest", "17:00", 60)]),
        ("Slow day and departure", [("Brunch", "food", "10:00", 75), ("Souvenir shopping", "experience", "12:30", 90)]),
    ]
    days: list[DayPlan] = []
    per_day_budget = prefs.budget_total / max(prefs.nights + 1, 1)
    for i in range(prefs.nights + 1):
        theme, items = templates[i % len(templates)]
        activities = [
            Activity(
                title=f"{title} in {prefs.destination}",
                kind=kind,
                start_time=start,
                duration_minutes=duration,
                area=prefs.destination,
                estimated_cost=round(per_day_budget * 0.25, 2),
                notes="Sample plan: add GEMINI_API_KEY to generate a real itinerary.",
            )
            for title, kind, start, duration in items
        ]
        days.append(
            DayPlan(day=i + 1, date=prefs.start_date + timedelta(days=i), theme=theme, activities=activities)
        )
    return Itinerary(
        title=f"Sample {prefs.destination} itinerary",
        summary="Deterministic sample used when no Gemini key is configured.",
        days=days,
        currency=prefs.currency,
        tips=["Set GEMINI_API_KEY to switch from sample data to real generation."],
        generated_by="sample",
    )


async def generate_itinerary(prefs: TripPreferences) -> Itinerary:
    if not settings.gemini_enabled:
        return sample_itinerary(prefs)
    text = await _call_gemini(build_prompt(prefs))
    return _to_itinerary(_extract_json(text), prefs, generated_by="gemini")


async def regenerate_day(prefs: TripPreferences, itinerary: Itinerary, day_number: int, instruction: Optional[str]) -> DayPlan:
    current = next((d for d in itinerary.days if d.day == day_number), None)
    if current is None:
        raise ValueError(f"day {day_number} is not part of this trip")
    if not settings.gemini_enabled:
        fresh = sample_itinerary(prefs).days[(day_number - 1) % 5]
        fresh.day = day_number
        fresh.date = current.date
        return fresh
    prompt = (
        build_prompt(prefs)
        + "\n\nREWRITE ONLY THIS DAY\n"
        + f"Day {day_number} ({current.date}). Current plan: "
        + json.dumps([a.model_dump() for a in current.activities])
        + (f"\nTraveller instruction: {instruction}" if instruction else "\nGive a different mix of activities.")
        + '\nReply with JSON of the form {"theme": string, "activities": [...]} only.'
    )
    text = await _call_gemini(prompt, temperature=0.9)
    raw = _extract_json(text)
    activities = [Activity(**item) for item in raw.get("activities", [])]
    return DayPlan(day=day_number, date=current.date, theme=raw.get("theme", current.theme), activities=activities)
