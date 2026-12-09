"""Route and time optimisation.

Gemini decides *what* to do; this module makes the day physically possible.
It is deterministic on purpose: ordering, travel time and budget checks must
be explainable and testable, not another model guess.
"""
from __future__ import annotations

import math
from typing import Iterable

from .models import Activity, DayPlan, Itinerary, TripPreferences

AVG_SPEED_KMH = 18.0  # urban mix of walking and transit
DEFAULT_HOP_MINUTES = 20


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = math.sin(dlat / 2) ** 2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlon / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def travel_minutes(a: Activity, b: Activity) -> int:
    if None not in (a.lat, a.lng, b.lat, b.lng):
        km = haversine_km(a.lat, a.lng, b.lat, b.lng)  # type: ignore[arg-type]
        return max(int(km / AVG_SPEED_KMH * 60), 5)
    if a.area and b.area and a.area.strip().lower() == b.area.strip().lower():
        return 10
    return DEFAULT_HOP_MINUTES


def _minutes(value: str) -> int:
    hours, _, mins = value.partition(":")
    return int(hours) * 60 + int(mins or 0)


def _clock(total: int) -> str:
    return f"{(total // 60) % 24:02d}:{total % 60:02d}"


def optimise_day(day: DayPlan, pace: str = "balanced") -> DayPlan:
    activities = sorted(day.activities, key=lambda a: _minutes(a.start_time))
    total_travel = 0
    warnings: list[str] = []
    for previous, current in zip(activities, activities[1:]):
        hop = travel_minutes(previous, current)
        total_travel += hop
        ready = _minutes(previous.start_time) + previous.duration_minutes + hop
        if ready > _minutes(current.start_time):
            current.start_time = _clock(ready)
            warnings.append(f"{current.title} moved later to allow for travel and the previous stop")
    latest = max((_minutes(a.start_time) + a.duration_minutes for a in activities), default=0)
    if pace == "relaxed" and latest > 21 * 60:
        warnings.append("Day runs past 21:00 which is late for a relaxed pace")
    if pace == "packed" and latest < 17 * 60 and len(activities) < 5:
        warnings.append("Day finishes early for a packed pace; consider one more stop")
    cost = round(sum(a.estimated_cost for a in activities), 2)
    return day.model_copy(
        update={
            "activities": activities,
            "travel_minutes": total_travel,
            "estimated_cost": cost,
            "warnings": day.warnings + warnings,
        }
    )


def optimise_itinerary(itinerary: Itinerary, prefs: TripPreferences) -> Itinerary:
    days = [optimise_day(day, prefs.pace) for day in itinerary.days]
    total = round(sum(day.estimated_cost for day in days), 2)
    tips = list(itinerary.tips)
    if total > prefs.budget_total:
        overshoot = round(total - prefs.budget_total, 2)
        tips.append(f"Estimated spend is {overshoot} {prefs.currency} over budget; drop one paid activity per day.")
    if any(day.travel_minutes > 180 for day in days):
        tips.append("One day has more than three hours of travel; consider re-grouping stops by area.")
    return itinerary.model_copy(update={"days": days, "total_estimated_cost": total, "tips": tips})


def budget_breakdown(itinerary: Itinerary) -> dict[str, float]:
    totals: dict[str, float] = {}
    for day in itinerary.days:
        for activity in day.activities:
            totals[activity.kind] = round(totals.get(activity.kind, 0.0) + activity.estimated_cost, 2)
    return totals
