# Architecture

```
Browser (React/Vite)
      │  JSON over HTTPS
      ▼
FastAPI service (Render)
      │            │
      │            └──► Gemini API (generateContent, JSON mode)
      ▼
Supabase PostgREST  ──(fallback)──► SQLite file
```

## Request flow for a new trip

1. `POST /api/trips` validates `TripPreferences` (Pydantic). Dates and budget are
   checked before any model call, so a bad request never costs a Gemini call.
2. `gemini.build_prompt` turns the preferences into a structured brief plus an
   explicit JSON contract.
3. Gemini returns JSON. `gemini._extract_json` tolerates a fenced code block,
   which models still emit occasionally.
4. `optimizer.optimise_itinerary` sorts each day, inserts travel time between
   stops, re-times anything that would overlap, sums costs and adds warnings.
5. `db.get_store()` writes the trip to Supabase, or to SQLite when Supabase
   credentials are absent.

## Why the split

* **Gemini decides content, Python decides feasibility.** Model output is
  creative but unreliable about arithmetic and sequencing. Keeping ordering,
  travel time and budget checks in deterministic code makes the plan explainable
  and testable.
* **Two stores behind one interface.** Evaluators can clone and run with no
  accounts; production runs on Supabase. `Store` is a five-method interface, so
  the swap is a factory call.
* **Share tokens instead of accounts.** A trip can be shared read-only with a
  random token (`/api/share/{token}`). There is no user auth in this build, which
  is a deliberate scope decision: the brief asks for planning, not login.

## Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` | Which mode is live (Gemini configured? Supabase or SQLite) |
| GET | `/api/destinations/suggest` | Rule-based destination shortlist |
| POST | `/api/trips` | Generate + save a trip |
| GET | `/api/trips` | List saved trips |
| GET | `/api/trips/{id}` | One trip |
| PATCH | `/api/trips/{id}` | Update traveller notes or share token |
| DELETE | `/api/trips/{id}` | Delete a trip |
| POST | `/api/trips/{id}/regenerate-day` | Rewrite one day, optionally with an instruction |
| POST | `/api/trips/{id}/share` | Mint a read-only share token |
| GET | `/api/share/{token}` | Public read-only trip |
| GET | `/api/trips/{id}/export?format=markdown\|json` | Download the plan |
