"""HTTP surface.

Routes map to the epics on the project Kanban:
  /api/destinations/suggest  -> Epic 3 (preference capture + recommendation)
  /api/trips                 -> Epic 4 (generation) + Epic 5 (save/manage)
  /api/trips/{id}/regenerate-day -> Epic 4 (personalisation)
  /api/trips/{id}/share      -> Epic 5 (share & export)
"""
from __future__ import annotations

import secrets
from datetime import date
from typing import Optional

from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, PlainTextResponse

from . import gemini, optimizer, recommender
from .config import settings
from .db import Store, get_store
from .models import (
    DestinationSuggestion,
    Itinerary,
    RegenerateDayRequest,
    Trip,
    TripPreferences,
    TripSummary,
    UpdateTripRequest,
)

app = FastAPI(
    title="Personalized Travel Itinerary Planner",
    version="1.0.0",
    description="Generates, saves, edits and shares AI-built day-by-day itineraries.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins or ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def store() -> Store:
    return get_store()


@app.get("/health")
def health() -> dict:
    return {
        "status": "ok",
        "gemini": "configured" if settings.gemini_enabled else "sample-mode",
        "storage": "supabase" if settings.supabase_enabled else "sqlite",
        "model": settings.gemini_model,
    }


@app.get("/api/destinations/suggest", response_model=list[DestinationSuggestion])
def suggest_destinations(
    interests: list[str] = Query(default_factory=list),
    budget_total: float = Query(default=30000, gt=0),
    days: int = Query(default=3, ge=1, le=30),
    travelers: int = Query(default=1, ge=1, le=20),
) -> list[DestinationSuggestion]:
    return recommender.suggest_for_query(interests, budget_total, days, travelers)


@app.post("/api/trips", response_model=Trip, status_code=201)
async def create_trip(prefs: TripPreferences, db: Store = Depends(store)) -> Trip:
    try:
        itinerary = await gemini.generate_itinerary(prefs)
    except Exception as exc:  # model or network failure must not lose the request
        raise HTTPException(status_code=502, detail=f"itinerary generation failed: {exc}") from exc
    itinerary = optimizer.optimise_itinerary(itinerary, prefs)
    return db.create(prefs, itinerary)


@app.get("/api/trips", response_model=list[TripSummary])
def list_trips(limit: int = Query(default=50, ge=1, le=200), db: Store = Depends(store)) -> list[TripSummary]:
    return db.list(limit=limit)


@app.get("/api/trips/{trip_id}", response_model=Trip)
def get_trip(trip_id: str, db: Store = Depends(store)) -> Trip:
    trip = db.get(trip_id)
    if not trip:
        raise HTTPException(status_code=404, detail="trip not found")
    return trip


@app.patch("/api/trips/{trip_id}", response_model=Trip)
def update_trip(trip_id: str, body: UpdateTripRequest, db: Store = Depends(store)) -> Trip:
    existing = db.get(trip_id)
    if not existing:
        raise HTTPException(status_code=404, detail="trip not found")
    fields: dict = {}
    if body.share_token is not None:
        fields["share_token"] = body.share_token
    if body.notes is not None:
        # Traveller notes live inside the preferences document, not in their own column.
        prefs = existing.preferences.model_copy(update={"notes": body.notes})
        fields["preferences"] = prefs.model_dump(mode="json")
    if not fields:
        raise HTTPException(status_code=400, detail="nothing to update")
    trip = db.update(trip_id, **fields)
    if not trip:
        raise HTTPException(status_code=404, detail="trip not found")
    return trip


@app.delete("/api/trips/{trip_id}")
def delete_trip(trip_id: str, db: Store = Depends(store)) -> dict:
    if not db.delete(trip_id):
        raise HTTPException(status_code=404, detail="trip not found")
    return {"deleted": trip_id}


@app.post("/api/trips/{trip_id}/regenerate-day", response_model=Trip)
async def regenerate_day(trip_id: str, body: RegenerateDayRequest, db: Store = Depends(store)) -> Trip:
    trip = db.get(trip_id)
    if not trip:
        raise HTTPException(status_code=404, detail="trip not found")
    try:
        fresh = await gemini.regenerate_day(trip.preferences, trip.itinerary, body.day, body.instruction)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"regeneration failed: {exc}") from exc
    days = [fresh if d.day == body.day else d for d in trip.itinerary.days]
    updated = optimizer.optimise_itinerary(trip.itinerary.model_copy(update={"days": days}), trip.preferences)
    trip = db.update(trip_id, itinerary=updated.model_dump(mode="json"))
    assert trip is not None
    return trip


@app.post("/api/trips/{trip_id}/share", response_model=dict)
def share_trip(trip_id: str, db: Store = Depends(store)) -> dict:
    trip = db.get(trip_id)
    if not trip:
        raise HTTPException(status_code=404, detail="trip not found")
    token = trip.share_token or secrets.token_urlsafe(12)
    db.update(trip_id, share_token=token)
    return {"share_token": token, "path": f"/api/share/{token}"}


@app.get("/api/share/{token}", response_model=Trip)
def read_shared(token: str, db: Store = Depends(store)) -> Trip:
    trip = db.get_by_share_token(token)
    if not trip:
        raise HTTPException(status_code=404, detail="shared trip not found")
    return trip


def _render_markdown(trip: Trip) -> str:
    prefs = trip.preferences
    lines = [
        f"# {trip.itinerary.title}",
        "",
        f"**{prefs.destination}** · {prefs.start_date} to {prefs.end_date} · {prefs.travelers} traveller(s)",
        "",
        trip.itinerary.summary,
        "",
        f"Estimated total: {trip.itinerary.total_estimated_cost} {trip.itinerary.currency} of {prefs.budget_total} {prefs.currency}",
        "",
    ]
    for day in trip.itinerary.days:
        lines.append(f"## Day {day.day} · {day.date} · {day.theme}")
        for activity in day.activities:
            cost = f"{activity.estimated_cost:g} {trip.itinerary.currency}" if activity.estimated_cost else "free"
            lines.append(f"- {activity.start_time} **{activity.title}** ({activity.kind}, {activity.duration_minutes} min, {cost})")
        if day.warnings:
            lines.append(f"- _notes_: {'; '.join(day.warnings)}")
        lines.append("")
    if trip.itinerary.tips:
        lines.append("## Tips")
        lines.extend(f"- {tip}" for tip in trip.itinerary.tips)
    return "\n".join(lines)


@app.get("/api/trips/{trip_id}/export")
def export_trip(
    trip_id: str,
    format: str = Query(default="markdown", pattern="^(markdown|json)$"),
    db: Store = Depends(store),
):
    trip = db.get(trip_id)
    if not trip:
        raise HTTPException(status_code=404, detail="trip not found")
    if format == "json":
        return JSONResponse(trip.itinerary.model_dump(mode="json"))
    return PlainTextResponse(_render_markdown(trip), media_type="text/markdown")
