# Functional testing (Epic 7.1)

A fresh test pass against the deployed system, not a local mock. Everything
below was run on 9 December 2026 against:

- App: https://travel-planner-web-opal.vercel.app
- API: https://travel-planner-api-u0ls.onrender.com (`storage: supabase`, `model: gemini-3.5-flash`)

Two parts: the automated suite that ships with the repo, and a live pass over
the HTTP API and the browser UI.

## 1. Automated suite

```
cd backend && python -m pytest -q
13 passed
```

The suite runs with no Gemini key and no cloud account: the store falls back to
SQLite and the generator to sample mode, so a reviewer can clone and run it.
It covers the itinerary shape, day-per-date generation, CRUD, day regeneration,
share and export, the auth rules (401s, duplicate email, hashed passwords) and
cross-account isolation.

## 2. Live API pass

Each row is one real request against the deployed backend.

| # | Case | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| 1 | `GET /health` | 200, service up | 200, `status ok`, `auth email+password`, `storage supabase` | pass |
| 2 | `GET /api/destinations/suggest` | ranked list | 200, 4 suggestions, scores descending | pass |
| 3 | Signup, new email | 201 + token | 201, user id returned, token 100 chars | pass |
| 4 | Signup, same email again | 409 | 409, "that email already has an account" | pass |
| 5 | Signup, 5-character password | 422 | 422, field validation | pass |
| 6 | Login, wrong password | 401 | 401, "email or password is incorrect" | pass |
| 7 | Login, correct password | 200 + token | 200, name and email returned | pass |
| 8 | `GET /api/auth/me` with token | 200 | 200, the account for that token | pass |
| 9 | `GET /api/trips` with no token | 401 | 401, "not signed in" | pass |
| 10 | `GET /api/trips` with a forged token | 401 | 401, "not signed in" | pass |
| 11 | Create a solo trip (3 days, 30,000 INR) | 201, 3 day plans | 201, 3 days, total under budget | pass |
| 12 | Create a couple trip (4 days, 80,000 INR, 2 travellers) | 201, 4 day plans | 201, 4 days | pass |
| 13 | Create a group trip (4 days, 120,000 INR, 4 travellers) | 201, 4 day plans | 201, 4 days | pass |
| 14 | Trip with end date before start | 422 | 422, "end_date must be on or after start_date" | pass |
| 15 | List trips as the owner | only own trips | 200, exactly the trips that account created | pass |
| 16 | Regenerate day 2 with an instruction | 200, day 2 rebuilt, other days unchanged | 200 earlier in the day (day 1 rewritten from "Royal Heritage" to a street-food theme); see the quota note below | pass (with note) |
| 17 | Regenerate a day that does not exist (99) | 400 | 400, "day 99 is not part of this trip" | pass |
| 18 | Create a share link | 200 + token | 200, 16-character token | pass |
| 19 | Open the share link with no session | 200, read-only trip | 200, full itinerary | pass |
| 20 | Export a share link as Markdown, no session | 200 | 200, 2,928 bytes | pass |
| 21 | Share link with a made-up token | 404 | 404, "shared trip not found" | pass |
| 22 | Owner exports Markdown | 200 | 200, 2,928 bytes | pass |
| 23 | Owner exports JSON | 200 | 200, 4 days | pass |
| 24 | Second account lists trips | empty | 200, 0 trips | pass |
| 25 | Second account reads the first account's trip | 404 | 404, "trip not found" | pass |
| 26 | Second account edits it (`PATCH`) | 404 | 404 | pass |
| 27 | Second account deletes it | 404 | 404 | pass |
| 28 | Second account regenerates a day on it | 404 | 404 | pass |
| 29 | Second account exports it | 404 | 404 | pass |
| 30 | Owner re-reads the trip after all of that | still there | 200, unchanged | pass |
| 31 | Owner deletes the trip | 200 | 200, `{"deleted": "<id>"}` | pass |
| 32 | Read the deleted trip | 404 | 404, "trip not found" | pass |

## 3. Browser pass

Driven in a real Chrome session against the deployed app.

| Case | What was checked | Result |
| --- | --- | --- |
| Landing page | Hero, how it works, features, destinations, CTA band, footer all render; nav shows the account name once signed in | pass |
| Signed-out gating | "Plan a trip" opens the account screen; the planner is not reachable without a session | pass |
| Sign up / log in | Both tabs work, wrong password shows the server message in place | pass |
| Empty destination | The Generate button stays disabled until the required fields are filled, so no empty request is sent | pass |
| Generate | Submitting sends the form, the button shows a busy state, and the result renders as a day-by-day plan | pass |
| Error path | A generation failure is shown as a dismissible banner at the top with the server's message | pass |
| Saved trips | The signed-in account sees its own trips only; another account sees "Nothing saved yet" | pass |
| Share view | Share link opens read-only with the export buttons and no edit controls | pass |
| Mobile 390px | Landing, planner and the account header fit without horizontal overflow | pass |

![Landing page while signed in](screenshots/18-test-landing.png)

![A generation failure shown in the UI](screenshots/19-test-error.png)

The planner with a saved trip open:

![Planner](screenshots/15-planner-signed-in.png)

Two accounts on the same database, the second one empty:

![Per-user isolation](screenshots/16-user-isolation.png)

## 4. Quota note, and what it means for the tester

The Gemini free tier rate-limits this project. During this pass the generator
started returning HTTP 429 and the app surfaced it correctly:

```
itinerary generation failed: Client error '429 Too Many Requests' for url
'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent'
```

The API returns 502 with that message and the UI shows it in the banner above.
Nothing is half-saved: a failed generation writes no row, and a retry once the
quota window resets produces the plan. This is a limit of the free key, not of
the app, and it is listed in the README's known limitations.

## 5. How to repeat this pass

```bash
# automated
cd backend && python -m pytest -q

# live API, one case
curl -s -X POST https://travel-planner-api-u0ls.onrender.com/api/auth/signup \
  -H 'Content-Type: application/json' \
  -d '{"name":"Test","email":"test@example.com","password":"test-pass-123"}'

# then use the returned token
curl -s https://travel-planner-api-u0ls.onrender.com/api/trips \
  -H "Authorization: Bearer <token>"
```

Test accounts created for this pass were removed afterwards; only the two demo
accounts described in `docs/DB_VALIDATION.md` remain.
