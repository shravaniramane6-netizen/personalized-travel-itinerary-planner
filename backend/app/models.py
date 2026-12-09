"""Request/response models.

The itinerary shape here is also what we ask Gemini to return, so the API
contract and the model contract stay identical.
"""
from __future__ import annotations

from datetime import date
from typing import Literal, Optional

from pydantic import BaseModel, Field, field_validator

Pace = Literal["relaxed", "balanced", "packed"]
BudgetBand = Literal["budget", "mid", "premium"]
TripScope = Literal["solo", "couple", "group"]


class TripPreferences(BaseModel):
    destination: str = Field(..., min_length=2, description="City or region, e.g. 'Kyoto, Japan'")
    start_date: date
    end_date: date
    budget_total: float = Field(..., gt=0, description="Total trip budget in the currency below")
    currency: str = Field(default="INR", min_length=2, max_length=3)
    interests: list[str] = Field(default_factory=list, description="e.g. food, museums, hiking")
    pace: Pace = "balanced"
    budget_band: BudgetBand = "mid"
    scope: TripScope = "solo"
    travelers: int = Field(default=1, ge=1, le=20)
    notes: Optional[str] = Field(default=None, max_length=500)

    @field_validator("end_date")
    @classmethod
    def _end_after_start(cls, v: date, info):
        start = info.data.get("start_date")
        if start and v < start:
            raise ValueError("end_date must be on or after start_date")
        return v

    @property
    def nights(self) -> int:
        return max((self.end_date - self.start_date).days, 0)


class Activity(BaseModel):
    title: str
    kind: Literal["attraction", "food", "transport", "stay", "experience", "rest"] = "attraction"
    start_time: str = Field(default="09:00", description="24h HH:MM local time")
    duration_minutes: int = Field(default=90, ge=15, le=720)
    area: Optional[str] = None
    estimated_cost: float = 0.0
    notes: Optional[str] = None
    lat: Optional[float] = None
    lng: Optional[float] = None


class DayPlan(BaseModel):
    day: int = Field(ge=1)
    date: date
    theme: str = ""
    activities: list[Activity] = Field(default_factory=list)
    estimated_cost: float = 0.0
    travel_minutes: int = 0
    warnings: list[str] = Field(default_factory=list)


class Itinerary(BaseModel):
    title: str
    summary: str
    days: list[DayPlan]
    total_estimated_cost: float = 0.0
    currency: str = "INR"
    tips: list[str] = Field(default_factory=list)
    generated_by: str = "gemini"


class Trip(BaseModel):
    id: str
    preferences: TripPreferences
    itinerary: Itinerary
    created_at: str
    updated_at: str
    share_token: Optional[str] = None


class TripSummary(BaseModel):
    id: str
    destination: str
    start_date: date
    end_date: date
    title: str
    days: int
    created_at: str


class DestinationSuggestion(BaseModel):
    name: str
    why: str
    estimated_cost: float
    best_for: list[str] = Field(default_factory=list)
    score: float = 0.0


class RegenerateDayRequest(BaseModel):
    day: int = Field(ge=1)
    instruction: Optional[str] = Field(default=None, max_length=300)


class UpdateTripRequest(BaseModel):
    notes: Optional[str] = None
    share_token: Optional[str] = None

# --- accounts -------------------------------------------------------------


class UserPublic(BaseModel):
    id: str
    name: str
    email: str
    created_at: str


class SignupRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=80)
    email: str = Field(..., min_length=3, max_length=254)
    password: str = Field(..., min_length=8, max_length=128)

    @field_validator("name")
    @classmethod
    def _name_not_blank(cls, v: str) -> str:
        name = v.strip()
        if not name:
            raise ValueError("name is required")
        return name

    @field_validator("email")
    @classmethod
    def _valid_email(cls, v: str) -> str:
        email = v.strip().lower()
        if "@" not in email or "." not in email.split("@")[-1] or email.startswith("@") or email.endswith("@"):
            raise ValueError("enter a valid email address")
        return email


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=254)
    password: str = Field(..., min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def _normalise(cls, v: str) -> str:
        return v.strip().lower()


class AuthResponse(BaseModel):
    token: str
    user: UserPublic
