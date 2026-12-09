# Personalized Travel Itinerary Planner

An AI travel planner: give it a destination, dates, a budget and a few
interests, and it builds a day-by-day itinerary you can save, edit, share and
export.

Built for the SmartBridge / Skill Wallet capstone on the Generative AI track.

| | |
| --- | --- |
| Frontend | React + Vite (Vercel) |
| Backend | FastAPI (Render) |
| Database | Supabase Postgres, with a SQLite fallback |
| Model | Google Gemini via the Generative Language API |
| Accounts | Email + password, PBKDF2 hashes, signed session tokens |

## Live deployment

| | |
| --- | --- |
| App | <https://travel-planner-web-opal.vercel.app> |
| API | <https://travel-planner-api-u0ls.onrender.com> (`/health` for status) |
| Build log | [`docs/PROCESS.md`](docs/PROCESS.md) - stage by stage, with screenshots |

Both run on free tiers. The Render instance sleeps after inactivity, so the first
request after a pause can take 30-50 seconds.

**Storage is Supabase Postgres.** The backend talks to PostgREST through
`backend/app/db.py`, so there is no extra SDK dependency. `/health` reports
`storage: supabase` and a saved trip survives a Render restart because the row
lives in the Supabase table, not on the instance disk. A SQLite store sits behind
the same interface for local runs, so the app works without any cloud setup.

## Screens

The app opens on a landing page and the planner lives at `/#/plan`.

![Landing page](docs/screenshots/11-landing.png)

![Planner with a generated plan](docs/screenshots/09-live-app.png)

![Shared read-only plan](docs/screenshots/10-shared-view.png)

Both screens are responsive down to a 390px phone width:

![Mobile widths](docs/screenshots/13-mobile.png)

![Mobile with accounts](docs/screenshots/17-auth-mobile.png)

All illustrations (hero scene, destination tiles, icons, favicon) are SVGs drawn
for this project, so there are no stock photos and no image licences to clear.

## What it does

* **Preference capture** - destination, dates, total budget, currency, travellers,
  trip type (solo / couple / group), pace (relaxed / balanced / packed), budget
  band and interests, plus a free-text note.
* **Destination suggestions** - a rule-based engine ranks a curated catalogue
  against your interests and per-day budget before any model call.
* **Generation** - Gemini returns a strict JSON itinerary; the backend then
  re-times overlapping stops, inserts travel time, sums the cost and warns when
  a day runs long or the trip runs over budget.
* **Single-day regeneration** - rewrite one day with an instruction such as
  "more street food, less walking" without touching the rest of the trip.
* **Save and manage** - every trip is stored and listed; open, edit notes or
  delete.
* **Share and export** - mint a read-only share link (it opens the app in a
  read-only view), or download the plan as Markdown or JSON.

The three scenarios from the brief (solo weekend, couple's personalised
vacation, small group multi-day trip) are all reachable from the same form: the
trip type and traveller count change how the prompt is built and how the
recommender scores destinations.

## Accounts and privacy

Every trip belongs to the account that created it. Sign up with a name, email
and password: no email confirmation step, no third-party login.

![Sign up](docs/screenshots/14-auth.png)

- Passwords are stored as salted PBKDF2-HMAC-SHA256 hashes (200k rounds). The
  plain password never reaches the database and is never returned by the API.
- The session token is signed with a server secret (`AUTH_SECRET`, or a value
  derived from the service key when that is unset) and carries the user id plus
  an expiry. The browser keeps it in local storage.
- Every trip route needs that token and is filtered by the owning user id.
  Asking for another account's trip returns 404, so the API does not even
  confirm the id exists.
- Share links stay public and read-only: `/?share=<token>` works for someone
  who is not signed in, including the Markdown export.

![The signed-in planner](docs/screenshots/15-planner-signed-in.png)

Two accounts, same database: the second one sees only its own (empty) list
while the first account's trip is still there.

![Per-user isolation](docs/screenshots/16-user-isolation.png)

## Stack, and why each piece

**React + Vite.** The brief names React. Vite over Create React App because CRA
is unmaintained and Vite builds this app in about a second, which matters when
Vercel redeploys on every push. No component library: the UI is six small
components and a stylesheet, so a reviewer can read the whole frontend in one
sitting.

**FastAPI.** The brief names FastAPI. It gives Pydantic validation for free,
which is what keeps malformed dates and negative budgets away from the model
call, and it generates the OpenAPI docs at `/docs` without extra work. Async
handlers mean the Gemini call does not block other requests.

**Supabase (Postgres) with a SQLite fallback.** Supabase is the database named in
the brief, and Postgres is the right call for structured trip documents with
JSONB preferences. The backend talks to it through PostgREST with `httpx`
instead of the Supabase SDK: fewer dependencies, smaller Render image, and the
same client works locally. SQLite sits behind the same five-method `Store`
interface so anyone can clone the repo and run it with no cloud account at all.

**Gemini through the REST API, not an SDK.** One HTTPS call, no version churn, no
extra wheel on the server. `generationConfig.responseMimeType` is set to JSON so
the reply parses cleanly, and `_extract_json` still handles a stray code fence.
The model is configurable (`GEMINI_MODEL`, default `gemini-3.5-flash`), so
swapping to a cheaper or newer model is an environment variable, not a code
change.

**Deterministic optimiser in Python.** Model output is creative but unreliable
about arithmetic and sequencing. Ordering by start time, estimating hop time
(haversine when coordinates exist, area matching otherwise), re-timing overlaps
and summing the budget happen in code that has unit tests. The itinerary is
therefore explainable: every warning the UI shows comes from a rule a reader can
check.

**Render for the backend, Vercel for the frontend.** Both have free tiers and
deploy straight from GitHub. Render runs a long-lived Python process, which is
what FastAPI wants; Vercel serves the static Vite build from its edge network.
Neither needs a credit card for the free plan used here.

## Documentation

- `docs/PROCESS.md` - the build, stage by stage, with screenshots
- `docs/TESTING.md` - functional test pass, case by case, with the live results
- `docs/DB_VALIDATION.md` - what was checked directly in the database
- `docs/CONCLUSION.md` - what was built, the choices behind it, and its limits

## Repository layout

```
backend/            FastAPI service
  app/config.py     environment parsing (single source of truth)
  app/models.py     Pydantic contracts, shared with the Gemini JSON shape
  app/gemini.py     prompt construction, API call, JSON parsing, sample mode
  app/optimizer.py  ordering, travel time, budget checks (pure functions)
  app/recommender.py destination scoring
  app/db.py         SupabaseStore + SQLiteStore behind one interface
  app/main.py       routes
  tests/            API and unit tests
frontend/           React + Vite app
supabase/schema.sql table, indexes, RLS note, updated_at trigger
docs/ARCHITECTURE.md request flow and design notes
render.yaml         Render blueprint
```

## Run it locally

Backend:

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env          # add GEMINI_API_KEY if you have one
uvicorn app.main:app --reload --port 8000
```

Without a key the API still works: `/health` reports `"gemini": "sample-mode"`
and itineraries are deterministic sample data, clearly labelled in the UI. That
is intentional, so the app is reviewable without anyone's credentials.

Frontend:

```bash
cd frontend
npm install
cp .env.example .env          # VITE_API_BASE=http://localhost:8000
npm run dev
```

Tests:

```bash
cd backend && pytest
```

## Environment variables

| Variable | Where | Required | Purpose |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | backend | no | Enables real generation. Without it the API runs in sample mode. |
| `GEMINI_MODEL` | backend | no | Defaults to `gemini-3.5-flash`. |
| `SUPABASE_URL` | backend | no | Project URL. Without it, SQLite is used. |
| `SUPABASE_SERVICE_KEY` | backend | no | Service role key; server side only, never in the frontend. |
| `ALLOWED_ORIGINS` | backend | no | Comma-separated CORS origins. |
| `AUTH_SECRET` | backend | no | Signing key for session tokens. If unset, a key is derived from `SUPABASE_SERVICE_KEY`. |
| `DATABASE_PATH` | backend | no | SQLite file path for local runs. |
| `VITE_API_BASE` | frontend | yes | Public URL of the backend. |

Secrets live only in Render's environment settings and a local `.env` that is
git-ignored. Nothing sensitive is committed.

## Database setup

Run `supabase/schema.sql` in the Supabase SQL editor once. It creates the
`trips` table, two indexes, an `updated_at` trigger, and turns on Row Level
Security with no policies, so only the service role key can read or write.

## Deployment

**Backend (Render).** New > Blueprint > point at this repo; `render.yaml` defines
the service. Add `GEMINI_API_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_KEY` and
`ALLOWED_ORIGINS` in the dashboard. Health check is `/health`.

**Frontend (Vercel).** Import the repo, set the root directory to `frontend`,
add `VITE_API_BASE` pointing at the Render URL, deploy.

## API

`GET /health` - mode and storage in use
`POST /api/auth/signup` - `{"name": "Riya", "email": "riya@example.com", "password": "..."}`
`POST /api/auth/login` - `{"email": "...", "password": "..."}` returns `{token, user}`
`GET /api/auth/me` - the signed-in account
`GET /api/destinations/suggest?interests=food&interests=temples&budget_total=60000&days=3`
`POST /api/trips` - generate and save (signed in)
`GET /api/trips` · `GET /api/trips/{id}` · `PATCH /api/trips/{id}` · `DELETE /api/trips/{id}`
`POST /api/trips/{id}/regenerate-day` - `{"day": 2, "instruction": "more street food"}`
`POST /api/trips/{id}/share` · `GET /api/share/{token}`
`GET /api/trips/{id}/export?format=markdown|json`
`GET /api/share/{token}/export?format=markdown|json` - export through a share link

Everything under `/api/trips` needs `Authorization: Bearer <token>` and only
touches the signed-in user's own trips. The two `/api/share/*` routes are the
only public read paths.

Interactive docs: `/docs` on the backend.

## Known limitations

* No user accounts. Trips are shared by unguessable token rather than tied to a
  login; adding auth is the obvious next step.
* Gemini's free tier rate-limits; a burst of generations can return 429s, which
  surface as a clear error in the UI rather than a partial plan.
* The Render free plan sleeps after inactivity, so the first request of the day
  is slow.
* Destination catalogue for suggestions is small and hand-written on purpose: it
  is a starting point for the model, not a travel inventory.
