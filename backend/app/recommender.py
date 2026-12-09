"""Destination recommendation engine.

A small curated catalogue scored against the traveller's interests and budget.
This runs before any model call: it gives the UI instant suggestions and gives
Gemini a shortlist to reason over instead of asking it to invent places.
"""
from __future__ import annotations

from .models import DestinationSuggestion, TripPreferences

CATALOGUE = [
    {"name": "Kyoto, Japan", "tags": ["culture", "food", "temples", "walking"], "daily_cost": 9000, "why": "Walkable temple districts, market food and day trips to Nara or Osaka."},
    {"name": "Udaipur, India", "tags": ["heritage", "lakes", "food", "photography"], "daily_cost": 4500, "why": "Compact heritage city with lake views and cheap local food."},
    {"name": "Hampi, India", "tags": ["history", "hiking", "photography", "budget"], "daily_cost": 3000, "why": "Ruins, boulder hills and slow cafés on a small budget."},
    {"name": "Goa, India", "tags": ["beaches", "food", "nightlife", "relaxed"], "daily_cost": 6000, "why": "Beach days, seafood and easy scooters between beaches."},
    {"name": "Bali, Indonesia", "tags": ["nature", "beaches", "wellness", "budget"], "daily_cost": 7000, "why": "Rice terraces, surf towns and cheap villas for groups."},
    {"name": "Singapore", "tags": ["city", "food", "family", "shopping"], "daily_cost": 14000, "why": "Hawker food, gardens and efficient transit for short trips."},
    {"name": "Lisbon, Portugal", "tags": ["city", "food", "history", "coast"], "daily_cost": 11000, "why": "Trams, viewpoints, seafood and beaches a train ride away."},
    {"name": "Tbilisi, Georgia", "tags": ["food", "wine", "history", "budget"], "daily_cost": 5500, "why": "Old town walks, wine bars and cheap mountain day trips."},
    {"name": "Manali, India", "tags": ["mountains", "hiking", "adventure", "budget"], "daily_cost": 3500, "why": "Mountain base for treks, cafés and slow days."},
    {"name": "Prague, Czechia", "tags": ["history", "architecture", "food", "city"], "daily_cost": 9500, "why": "Old town architecture, beer gardens and cheap tram passes."},
]


def _days(prefs: TripPreferences) -> int:
    return max(prefs.nights + 1, 1)


def score(prefs: TripPreferences, entry: dict) -> float:
    interests = {i.strip().lower() for i in prefs.interests}
    tags = set(entry["tags"])
    overlap = len(interests & tags)
    score = overlap * 2.0
    if "budget" in tags and prefs.budget_band == "budget":
        score += 1.0
    per_day = prefs.budget_total / _days(prefs) / max(prefs.travelers, 1)
    if per_day >= entry["daily_cost"]:
        score += 1.5
    elif per_day >= entry["daily_cost"] * 0.7:
        score += 0.5
    else:
        score -= 1.0
    if prefs.scope == "group" and "family" in tags:
        score += 0.5
    if prefs.pace == "relaxed" and {"relaxed", "wellness", "beaches"} & tags:
        score += 0.5
    return round(score, 2)


def suggest(prefs: TripPreferences, limit: int = 4) -> list[DestinationSuggestion]:
    ranked = sorted(
        (
            DestinationSuggestion(
                name=entry["name"],
                why=entry["why"],
                estimated_cost=round(entry["daily_cost"] * _days(prefs) * max(prefs.travelers, 1), 2),
                best_for=entry["tags"],
                score=score(prefs, entry),
            )
            for entry in CATALOGUE
            if entry["name"].lower() != prefs.destination.lower()
        ),
        key=lambda item: item.score,
        reverse=True,
    )
    return ranked[:limit]


def suggest_for_query(interests: list[str], budget_total: float, days: int, travelers: int = 1, limit: int = 4):
    class _Shim:
        pass

    from datetime import date, timedelta

    prefs = TripPreferences(
        destination="__none__",
        start_date=date.today(),
        end_date=date.today() + timedelta(days=max(days - 1, 0)),
        budget_total=budget_total,
        interests=interests,
        travelers=travelers,
        budget_band="budget" if budget_total / max(days, 1) < 5000 else "mid",
    )
    return suggest(prefs, limit=limit)
