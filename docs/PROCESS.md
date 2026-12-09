# Development process log

A real, ordered record of how this project was built, with the evidence for each
stage. Every screenshot here is a live capture from the actual session, taken at
the moment the work happened.

No secret appears in this document or in any screenshot. The Gemini API key was
created in Google AI Studio, which masks keys in its own list view (see
`docs/screenshots/02-gemini-api-key-masked.png`); the key value itself was never
written into the repo, a document, or a chat message.

## Timeline at a glance

| # | Stage | Evidence |
|---|-------|----------|
| 1 | Repo created, deploy key, folder structure | commit history, `README.md` |
| 2 | Backend + frontend built, tests passing | `backend/tests/`, test run below |
| 3 | Real end-to-end run against Gemini | section 3 below |
| 4 | Gemini API key created under the project owner's Google account | `02-gemini-api-key-masked.png` |
| 5 | Kanban board moved to reflect real progress | `05-kanban-in-progress.png` |
| 6 | Supabase project + schema | (screenshot removed on request) |
| 7 | Backend deployed to Render | `07-render-deploy.png` |
| 8 | Frontend deployed to Vercel | `08-vercel-deploy.png` |
| 9 | Live app smoke test | `09-live-app.png` |

## 1. Repository and environment

The code lives in one repository with two deployable halves:

```
backend/    FastAPI service: validation, Gemini call, deterministic optimiser, storage
frontend/   React + Vite single-page app
supabase/   SQL schema and row-level security policies
docs/       architecture notes and this log
```

Pushes were made over SSH with a repository deploy key, so no personal access
token was ever stored on the build machine. `.env` files are git-ignored; only
`.env.example` files are committed, and they contain key names with empty values.

## 2. Build and tests

The backend was written first, then the frontend against the real API contract.
Tests cover preference validation, the optimiser's ordering and budget rules,
the sample-mode fallback, share tokens and export:

```
$ cd backend && pytest -q
........                                                                 [100%]
8 passed
```

## 3. End-to-end run against the live Gemini API

Before any deployment, the whole path was exercised locally with a real key:
create a trip, generate the itinerary with Gemini, re-order and time it with the
optimiser, save it, read it back, share it and export it.

The generation call returned a valid four-day itinerary for a Goa trip on
`gemini-3.5-flash` (the model available to new API keys today; older
`gemini-2.5-flash` keys are rejected for new projects, which is why the default
in `backend/app/config.py` is `gemini-3.5-flash`).

## 4. Gemini API key

Created in Google AI Studio under the project owner's Google account, in the
`AILD` Cloud project, named "Travel Planner Backend", free tier, no billing
attached. The list view masks every key; that masked view is the screenshot.

The key is supplied to the backend as the `GEMINI_API_KEY` environment variable
on Render, and locally through an untracked `.env` file.

## 5. Kanban board

The board started at 24 tasks, all in To-Do. Cards were moved only when the
underlying work was really finished, and only to **In Progress**: nothing was
marked Reviewed or Completed, because nothing has been reviewed yet.

## 6. Supabase

The free plan allows two active projects per owner, and both slots were already
used, so the project could not be created at first. Pausing the unrelated project
freed a slot and `travel-planner` was created in the owner's work org.

| Setting | Value |
|---------|-------|
| Project | `travel-planner` (ref `ttjdrkgzaoiturfffwfv`) |
| Table | `public.trips` - id, destination, dates, title, preferences jsonb, itinerary jsonb, share_token, timestamps |
| Access | RLS on, no anon policy; the backend uses the service role key server-side only |

Steps:

1. Ran `supabase/schema.sql` in the SQL editor. It creates the table, two indexes,
   enables row level security and adds the `updated_at` trigger.
2. Added `SUPABASE_URL` and `SUPABASE_SERVICE_KEY` to the Render environment and
   redeployed.
3. Checked the switch: `GET /health` reports `"storage":"supabase"`.
4. Proof of persistence: `POST /api/trips` created a Jaipur trip (`201`,
   id `6d2dc8d82892`), `GET /api/trips/6d2dc8d82892` returned it, and the row is
   visible in the Supabase table editor. Because the row lives in
   Supabase, a Render restart no longer loses saved trips.

## 7. Render

Signed in to Render with the project owner's Google account, created a **free**
Web Service from the now-public GitHub repo. No card, no paid plan.

Configuration:

| Setting | Value |
|---------|-------|
| Repository | `https://github.com/shravaniramane6-netizen/personalized-travel-itinerary-planner` |
| Branch | `main` |
| Root directory | `backend` |
| Build command | `pip install -r requirements.txt` |
| Start command | `uvicorn app.main:app --host 0.0.0.0 --port $PORT` |
| Instance type | Free (0.1 CPU / 512 MB) |
| Env vars | `GEMINI_API_KEY`, `GEMINI_MODEL=gemini-3.5-flash`, `PYTHON_VERSION=3.12.7`, `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `ALLOWED_ORIGINS` |

The first build failed: Render defaulted to a Python version with no prebuilt
wheel for `pydantic-core`, so pip tried to compile it from source and the
metadata step errored. Pinning `PYTHON_VERSION=3.12.7` in the service
environment fixed it and the next build succeeded.

Live service: <https://travel-planner-api-u0ls.onrender.com>

```
$ curl https://travel-planner-api-u0ls.onrender.com/health
{"status":"ok","gemini":"configured","storage":"supabase","model":"gemini-3.5-flash"}

$ curl -X POST .../api/trips -d '{"destination":"Jaipur, India", ...}'
http=201  generated_by=gemini  days=3  title="Jaipur Solo Forts & Street Food Exploration"
```

The project was first blocked by the free-plan limit of two active projects per
owner. Pausing the other project freed a slot, `supabase/schema.sql` was run in
the SQL editor, and the two Supabase values were added to the Render environment.
Storage now reads `supabase` and a trip created through the API reads back from the
table, so saved trips no longer reset when the free instance spins down.

## 8. Vercel

The dashboard's "deploy from a Git URL" flow would have created a **copy** of the
repository under the owner's personal GitHub, so it was not used: the code stays
in the one repository. Instead the frontend was deployed from the local working
tree with the Vercel CLI and a scoped access token, which uploads the build
output and creates the project without touching GitHub.

```
$ cd frontend
$ vercel deploy --prod -y --project travel-planner-web --create-if-missing \
    --build-env VITE_API_BASE=https://travel-planner-api-u0ls.onrender.com
```

Two settings were needed after the first deploy:

- **Deployment protection off.** The first deploy was behind Vercel
  Authentication, which would have made the demo link ask visitors to sign in.
  Disabled for this project so the site is publicly viewable.
- **CORS.** `ALLOWED_ORIGINS` on the Render service was set to the Vercel
  domain, so the browser app can call the API.

Live app: <https://travel-planner-3tngfo8z7-avishkars-projects-057878f0.vercel.app>

## 9. Live smoke test

Through the deployed frontend, with the deployed backend: entered Udaipur,
2 days, 30,000 INR, interests temples and food, and generated a plan. The app
called the live API, Gemini returned a two-day itinerary, the optimiser timed
and costed it, the trip saved, and the day cards rendered with times, costs,
areas and a budget bar (5,700 INR of a 30,000 INR budget).

`docs/screenshots/09-live-app.png` is that result, including the "Gemini:
configured" badge and the per-day cost and travel-time chips.

## 11. Scenario checks on the clean link

All calls below ran against the live API behind
<https://travel-planner-web-opal.vercel.app>, with `Origin` set to that clean
domain so CORS was exercised at the same time.

| Scenario | Request | Result |
|----------|---------|--------|
| Solo | Udaipur, 3 days, INR 30,000, 1 traveller | `201`, trip `753b9011597b`, 3 day plans |
| Couple + regenerate day | Goa, 4 days, INR 80,000, 2 travellers | `201`, trip `434c46eb19d5`, 4 day plans; `POST /regenerate-day` for day 2 with "more outdoor activities, less shopping" returned the same trip with day 2 rebuilt |
| Group | Manali, 4 days, INR 120,000, 4 travellers | `201`, trip `03cdacb5ac21`, 4 day plans |

Share and export were checked on the group trip: `POST /api/trips/03cdacb5ac21/share`
returned token `XBkdpb3ED_21CS8S` (`/api/share/XBkdpb3ED_21CS8S`), and
`GET /api/trips/03cdacb5ac21/export?format=markdown` returned `200` with 2,232
bytes of Markdown.

The solo flow was also driven through the browser UI on the clean domain earlier
(screenshot `09-live-app.png`). The couple and group runs above are API-level
checks, not UI screenshots.

## 12. Landing page and UI redesign

The app used to open straight into the planner form. It now opens on a landing
page and the planner was rebuilt around the same API.

![Landing page](screenshots/11-landing.png)

- **Landing page**: hero with the promise and a CTA, "how it works" in three
  steps, six feature cards, four destination shortcuts that prefill the planner,
  a closing CTA band and a footer.
- **Planner**: two columns on desktop (form and saved trips on the left, the plan
  on the right), a segmented control for trip type and budget band, chips for
  interests, and a summary card with the budget meter above the day cards.
- **Day cards**: time gutter, kind tags (attraction, food, transport, rest),
  cost and travel minutes, and an inline "rewrite this day" control.
- **Share view**: the same summary and day cards, read-only, with the export
  buttons only.

![Destination cards](screenshots/12-destinations.png)

![Planner](screenshots/09-live-app.png)

![Shared read-only view](screenshots/10-shared-view.png)

**Mobile.** Verified at 390px wide for both the landing page and the planner.
The layout collapses to one column, the nav links fold away, and the day cards
keep the time gutter.

![Mobile widths](screenshots/13-mobile.png)

**Imagery.** Every illustration on the page (hero scene, four destination tiles,
icons, favicon) is an SVG drawn for this project. No stock photos and nothing
copied from the Pinterest references, so there is no licensing to clear.

**Bug found while testing the redesign.** The budget field had `min="1"` and
`step="500"`, which makes 60000 an invalid value, so the browser blocked the
form submit and nothing happened when the button was pressed. The step is now
`any`. Submitting, the busy state and the error banner were all re-tested after
the fix.

## 13. Accounts and per-user data

The app was single-user until now: anyone who opened it saw every saved trip.
This stage adds a simple email + password account system and scopes all data to
the signed-in user.

![Sign up](screenshots/14-auth.png)

**Backend**
- `app/auth.py` holds the two primitives: a salted PBKDF2-HMAC-SHA256 password
  hash (200k rounds) and an HMAC-signed session token carrying the user id and a
  seven-day expiry. Both are standard library, so the free Render instance keeps
  installing with no native build.
- `POST /api/auth/signup`, `POST /api/auth/login` and `GET /api/auth/me` are the
  three account routes. Signup rejects a duplicate email with 409; login answers
  "email or password is incorrect" for both a wrong password and an unknown
  address, so the endpoint does not reveal which emails exist.
- Every trip route now depends on the signed-in user. Reads, edits, day
  regeneration, deletion and export are filtered by `user_id`, and a trip that
  belongs to someone else answers 404 rather than 403, so ids are not confirmed.
- `GET /api/share/{token}` and the new `GET /api/share/{token}/export` stay
  public, so an existing share link keeps working for a signed-out reader.

**Database**
- New `public.users` table (id, name, email unique, password_hash, created_at).
- `public.trips` gains `user_id` referencing `users(id)` with cascade delete,
  plus an index on (user_id, created_at).
- Row Level Security stays on for both tables with no policies: only the service
  role key the server holds can read or write. The API is the only door.
- Migration in `supabase/migrate_users.sql`; the trips created before accounts
  existed had no owner and were deleted rather than left orphaned.

**Frontend**
- New `Auth.jsx` screen with Sign up / Log in tabs, inline validation and the
  server's error shown in place. `api.js` now attaches the bearer token and
  clears the session on any 401.
- The landing page nav shows Log in / Plan a trip when signed out, and the
  account name plus Log out when signed in. The planner header carries the name
  and Log out next to the API status.
- Signed out, "Plan a trip" opens the account screen; the planner itself is not
  reachable without a session.

**Verification with two accounts**

Two test accounts were created on the live deployment (Riya and Kabir). Riya
generated a three-day Udaipur plan; Kabir signed in afterwards and saw an empty
saved-trips list.

![Second account, empty list](screenshots/16-user-isolation.png)

API-level checks against the live backend, in the same order:

| Check | Result |
| --- | --- |
| `GET /api/trips` with no token | 401 |
| Signup with an existing email | 409 |
| Login with a wrong password | 401 |
| Riya's trip list | her Udaipur trip |
| Kabir's trip list | empty |
| Kabir reads / deletes / regenerates Riya's trip | 404 / 404 / 404 |
| Riya's trip after those attempts | still there (200) |
| Share link read and Markdown export, signed out | 200 and 200 |

![Mobile widths with accounts](screenshots/17-auth-mobile.png)

The mobile header was adjusted in the same pass: at 390px the account row no
longer pushes "Log out" off the screen.
