"""Persistence.

Two interchangeable stores behind one small interface:

* SupabaseStore - talks to PostgREST with httpx, so the backend has no heavy
  SDK dependency and the same code runs on Render.
* SQLiteStore - zero-config local fallback used for tests and for the demo
  when Supabase credentials are absent.

Why the fallback: the project must be runnable by an evaluator who clones the
repo without any cloud account. The Supabase path is the production one.

Accounts: `users` holds one row per account (password hash, never the
password). Every trip carries the `user_id` that created it, and every query
the app makes is filtered by that id, so one account can never read, edit or
delete another account's trips. Share links are the one deliberate exception:
they are read-only lookups by token.
"""
from __future__ import annotations

import json
import sqlite3
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

import httpx

from .config import settings
from .models import Trip, TripPreferences, TripSummary, UserPublic


def _now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _new_id() -> str:
    return uuid.uuid4().hex[:12]


class Store:
    # --- accounts ---------------------------------------------------------
    def create_user(self, name: str, email: str, password_hash: str) -> UserPublic:  # pragma: no cover
        raise NotImplementedError

    def get_user(self, user_id: str) -> Optional[UserPublic]:  # pragma: no cover
        raise NotImplementedError

    def get_user_by_email(self, email: str) -> Optional[dict]:  # pragma: no cover
        raise NotImplementedError

    # --- trips ------------------------------------------------------------
    def create(self, prefs: TripPreferences, itinerary, user_id: str) -> Trip:  # pragma: no cover
        raise NotImplementedError

    def get(self, trip_id: str, user_id: Optional[str] = None) -> Optional[Trip]:  # pragma: no cover
        raise NotImplementedError

    def list(self, user_id: str, limit: int = 50) -> list[TripSummary]:  # pragma: no cover
        raise NotImplementedError

    def delete(self, trip_id: str, user_id: str) -> bool:  # pragma: no cover
        raise NotImplementedError

    def update(self, trip_id: str, user_id: Optional[str] = None, **fields) -> Optional[Trip]:  # pragma: no cover
        raise NotImplementedError

    def get_by_share_token(self, token: str) -> Optional[Trip]:  # pragma: no cover
        raise NotImplementedError


class SQLiteStore(Store):
    def __init__(self, path: Path):
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self._init()

    def _conn(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.path)
        conn.row_factory = sqlite3.Row
        return conn

    def _init(self) -> None:
        with self._conn() as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS users (
                    id TEXT PRIMARY KEY,
                    name TEXT NOT NULL,
                    email TEXT NOT NULL UNIQUE,
                    password_hash TEXT NOT NULL,
                    created_at TEXT NOT NULL
                )
                """
            )
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS trips (
                    id TEXT PRIMARY KEY,
                    user_id TEXT,
                    destination TEXT NOT NULL,
                    start_date TEXT NOT NULL,
                    end_date TEXT NOT NULL,
                    title TEXT NOT NULL,
                    preferences TEXT NOT NULL,
                    itinerary TEXT NOT NULL,
                    share_token TEXT,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                )
                """
            )
            columns = {row["name"] for row in conn.execute("PRAGMA table_info(trips)")}
            if "user_id" not in columns:  # older local database
                conn.execute("ALTER TABLE trips ADD COLUMN user_id TEXT")
            conn.execute("CREATE INDEX IF NOT EXISTS idx_trips_share ON trips(share_token)")
            conn.execute("CREATE INDEX IF NOT EXISTS idx_trips_user ON trips(user_id, created_at)")

    # --- accounts ---------------------------------------------------------
    def create_user(self, name: str, email: str, password_hash: str) -> UserPublic:
        user_id = _new_id()
        created = _now()
        with self._conn() as conn:
            conn.execute(
                "INSERT INTO users (id, name, email, password_hash, created_at) VALUES (?,?,?,?,?)",
                (user_id, name, email, password_hash, created),
            )
        return UserPublic(id=user_id, name=name, email=email, created_at=created)

    def get_user(self, user_id: str) -> Optional[UserPublic]:
        with self._conn() as conn:
            row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        if not row:
            return None
        return UserPublic(id=row["id"], name=row["name"], email=row["email"], created_at=row["created_at"])

    def get_user_by_email(self, email: str) -> Optional[dict]:
        with self._conn() as conn:
            row = conn.execute("SELECT * FROM users WHERE email = ?", (email.lower(),)).fetchone()
        return dict(row) if row else None

    # --- trips ------------------------------------------------------------
    def _row_to_trip(self, row: sqlite3.Row) -> Trip:
        return Trip(
            id=row["id"],
            preferences=TripPreferences(**json.loads(row["preferences"])),
            itinerary=json.loads(row["itinerary"]),
            created_at=row["created_at"],
            updated_at=row["updated_at"],
            share_token=row["share_token"],
        )

    def create(self, prefs: TripPreferences, itinerary, user_id: str) -> Trip:
        trip_id = _new_id()
        now = _now()
        with self._conn() as conn:
            conn.execute(
                "INSERT INTO trips (id, user_id, destination, start_date, end_date, title, preferences, itinerary,"
                " share_token, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                (
                    trip_id,
                    user_id,
                    prefs.destination,
                    prefs.start_date.isoformat(),
                    prefs.end_date.isoformat(),
                    itinerary.title,
                    prefs.model_dump_json(),
                    itinerary.model_dump_json(),
                    None,
                    now,
                    now,
                ),
            )
        return self.get(trip_id, user_id)  # type: ignore[return-value]

    def get(self, trip_id: str, user_id: Optional[str] = None) -> Optional[Trip]:
        sql = "SELECT * FROM trips WHERE id = ?"
        params: list = [trip_id]
        if user_id is not None:
            sql += " AND user_id = ?"
            params.append(user_id)
        with self._conn() as conn:
            row = conn.execute(sql, params).fetchone()
        return self._row_to_trip(row) if row else None

    def list(self, user_id: str, limit: int = 50) -> list[TripSummary]:
        with self._conn() as conn:
            rows = conn.execute(
                "SELECT id, destination, start_date, end_date, title, created_at FROM trips"
                " WHERE user_id = ? ORDER BY created_at DESC LIMIT ?",
                (user_id, limit),
            ).fetchall()
        return [
            TripSummary(
                id=r["id"],
                destination=r["destination"],
                start_date=r["start_date"],
                end_date=r["end_date"],
                title=r["title"],
                days=0,
                created_at=r["created_at"],
            )
            for r in rows
        ]

    def delete(self, trip_id: str, user_id: str) -> bool:
        with self._conn() as conn:
            cur = conn.execute("DELETE FROM trips WHERE id = ? AND user_id = ?", (trip_id, user_id))
        return cur.rowcount > 0

    def update(self, trip_id: str, user_id: Optional[str] = None, **fields) -> Optional[Trip]:
        if not fields:
            return self.get(trip_id, user_id)
        fields["updated_at"] = _now()
        assignments = ", ".join(f"{key} = ?" for key in fields)
        values = [json.dumps(v) if isinstance(v, (dict, list)) else v for v in fields.values()]
        sql = f"UPDATE trips SET {assignments} WHERE id = ?"
        params = [*values, trip_id]
        if user_id is not None:
            sql += " AND user_id = ?"
            params.append(user_id)
        with self._conn() as conn:
            conn.execute(sql, params)
        return self.get(trip_id, user_id)

    def get_by_share_token(self, token: str) -> Optional[Trip]:
        with self._conn() as conn:
            row = conn.execute("SELECT * FROM trips WHERE share_token = ?", (token,)).fetchone()
        return self._row_to_trip(row) if row else None


class SupabaseStore(Store):
    """PostgREST client.

    Tables:
      users(id, name, email unique, password_hash, created_at)
      trips(id, user_id, destination, start_date, end_date, title,
            preferences jsonb, itinerary jsonb, share_token, created_at, updated_at)
    """

    def __init__(self, url: str, key: str, prefix: str = ""):
        self.base = f"{url}/rest/v1/{prefix}trips"
        self.users = f"{url}/rest/v1/{prefix}users"
        self.headers = {
            "apikey": key,
            "Authorization": f"Bearer {key}",
            "Content-Type": "application/json",
            "Prefer": "return=representation",
        }

    # --- accounts ---------------------------------------------------------
    def create_user(self, name: str, email: str, password_hash: str) -> UserPublic:
        payload = {
            "id": _new_id(),
            "name": name,
            "email": email,
            "password_hash": password_hash,
            "created_at": _now(),
        }
        r = httpx.post(self.users, headers=self.headers, json=payload, timeout=20)
        if r.status_code == 409:
            raise ValueError("email already registered")
        r.raise_for_status()
        row = r.json()[0]
        return UserPublic(id=row["id"], name=row["name"], email=row["email"], created_at=row["created_at"])

    def get_user(self, user_id: str) -> Optional[UserPublic]:
        r = httpx.get(f"{self.users}?id=eq.{user_id}&select=*", headers=self.headers, timeout=20)
        r.raise_for_status()
        rows = r.json()
        if not rows:
            return None
        row = rows[0]
        return UserPublic(id=row["id"], name=row["name"], email=row["email"], created_at=row["created_at"])

    def get_user_by_email(self, email: str) -> Optional[dict]:
        r = httpx.get(f"{self.users}?email=eq.{email.lower()}&select=*", headers=self.headers, timeout=20)
        r.raise_for_status()
        rows = r.json()
        return rows[0] if rows else None

    # --- trips ------------------------------------------------------------
    def _row_to_trip(self, row: dict) -> Trip:
        return Trip(
            id=row["id"],
            preferences=TripPreferences(**row["preferences"]),
            itinerary=row["itinerary"],
            created_at=row["created_at"],
            updated_at=row["updated_at"],
            share_token=row.get("share_token"),
        )

    def create(self, prefs: TripPreferences, itinerary, user_id: str) -> Trip:
        now = _now()
        payload = {
            "id": _new_id(),
            "user_id": user_id,
            "destination": prefs.destination,
            "start_date": prefs.start_date.isoformat(),
            "end_date": prefs.end_date.isoformat(),
            "title": itinerary.title,
            "preferences": json.loads(prefs.model_dump_json()),
            "itinerary": json.loads(itinerary.model_dump_json()),
            "share_token": None,
            "created_at": now,
            "updated_at": now,
        }
        r = httpx.post(self.base, headers=self.headers, json=payload, timeout=20)
        r.raise_for_status()
        return self._row_to_trip(r.json()[0])

    def get(self, trip_id: str, user_id: Optional[str] = None) -> Optional[Trip]:
        query = f"{self.base}?id=eq.{trip_id}&select=*"
        if user_id is not None:
            query += f"&user_id=eq.{user_id}"
        r = httpx.get(query, headers=self.headers, timeout=20)
        r.raise_for_status()
        rows = r.json()
        return self._row_to_trip(rows[0]) if rows else None

    def list(self, user_id: str, limit: int = 50) -> list[TripSummary]:
        r = httpx.get(
            f"{self.base}?user_id=eq.{user_id}&select=id,destination,start_date,end_date,title,itinerary,created_at"
            f"&order=created_at.desc&limit={limit}",
            headers=self.headers,
            timeout=20,
        )
        r.raise_for_status()
        return [
            TripSummary(
                id=row["id"],
                destination=row["destination"],
                start_date=row["start_date"],
                end_date=row["end_date"],
                title=row["title"],
                days=len(row.get("itinerary", {}).get("days", [])),
                created_at=row["created_at"],
            )
            for row in r.json()
        ]

    def delete(self, trip_id: str, user_id: str) -> bool:
        r = httpx.delete(f"{self.base}?id=eq.{trip_id}&user_id=eq.{user_id}", headers=self.headers, timeout=20)
        r.raise_for_status()
        return bool(r.json())

    def update(self, trip_id: str, user_id: Optional[str] = None, **fields) -> Optional[Trip]:
        fields["updated_at"] = _now()
        query = f"{self.base}?id=eq.{trip_id}"
        if user_id is not None:
            query += f"&user_id=eq.{user_id}"
        r = httpx.patch(query, headers=self.headers, json=fields, timeout=20)
        r.raise_for_status()
        rows = r.json()
        return self._row_to_trip(rows[0]) if rows else None

    def get_by_share_token(self, token: str) -> Optional[Trip]:
        r = httpx.get(f"{self.base}?share_token=eq.{token}&select=*", headers=self.headers, timeout=20)
        r.raise_for_status()
        rows = r.json()
        return self._row_to_trip(rows[0]) if rows else None


def get_store() -> Store:
    if settings.supabase_enabled:
        return SupabaseStore(settings.supabase_url, settings.supabase_service_key, settings.supabase_prefix)
    return SQLiteStore(settings.database_path)
