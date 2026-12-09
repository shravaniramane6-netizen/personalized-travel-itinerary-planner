# Conclusion

## What was built

A working AI travel planner, deployed and usable:

- **Landing page** that explains the product and leads into the planner.
- **Accounts**: name, email and password. Each account sees only its own trips.
- **Planner**: destination, dates, budget, who is going, pace, budget band and
  interests go in; a day-by-day itinerary comes out.
- **Itinerary**: per-day theme, timed stops with kind, cost and travel time, a
  budget meter, and warnings when a day is tight.
- **Rewrite one day** in plain language without touching the rest of the plan.
- **Share** a read-only link that needs no account, and **export** to Markdown
  or JSON.
- **Saved trips** in Postgres, scoped to the signed-in user.

Live app: https://travel-planner-web-opal.vercel.app
Backend: https://travel-planner-api-u0ls.onrender.com (`/health`, `/docs`)

## The tech choices, and why

| Choice | Why |
| --- | --- |
| React + Vite | Small build, instant reload while iterating, and the whole app is three views. No framework overhead was needed. |
| FastAPI | Typed request models give validation and the OpenAPI docs for free, and the same models double as the contract we ask the model to satisfy. |
| Gemini (Generative Language API) | On the brief's Google Cloud track, has a usable free tier, and returns structured JSON well. |
| Supabase Postgres | Real SQL with a REST API, no server to manage, and Row Level Security available for defence in depth. |
| SQLite fallback | A reviewer can clone the repo and run it with no cloud account at all. |
| Vercel + Render | Both have free tiers that fit a demo, and both deploy from the repo. |
| Hand-written auth (PBKDF2 + signed tokens) | The app needs sessions, not a social login. Two standard-library primitives keep the dependency list and the install time down, which matters on a free instance. |

## What works, and what is limited

Working and verified on the live deployment: generation, saving, per-user
isolation, day regeneration, sharing, both exports, accounts, and the mobile
layout. See `docs/TESTING.md` for the case-by-case evidence and
`docs/DB_VALIDATION.md` for the database side.

Honest limits:

- **Free-tier quota.** Gemini rate-limits the free key. When it does, the API
  answers 502 with the provider's message and the UI shows it; a retry after the
  window resets works. A paid key removes this.
- **Free-tier cold starts.** The Render service sleeps after inactivity, so the
  first request can take up to ~50 seconds.
- **No email confirmation or password reset.** Deliberate: the brief asked for
  simple auth. A production version would need a verified email and a reset flow.
- **No image uploads, bookings or payments.** The planner plans; it does not
  book.
- **The model can be generic.** Plans are plausible rather than researched per
  venue, and opening hours or prices are estimates the traveller should check.
- **Single currency per trip** (INR by default), no live exchange rates.

## How AI tooling was used

- **In the product:** Gemini writes the itinerary and rewrites a single day. The
  backend asks for a strict JSON shape, validates it with Pydantic, then the
  optimiser re-orders stops, adds travel time and trims to the budget.
- **In the build:** the code in this repo was written with AI assistance - an AI
  coding agent working in the project, plus ChatGPT for prompt and structure
  ideas, which is what activities 1.1 and 1.2 describe. **Cursor itself was not
  used** for this build; the environment was a different AI-assisted setup, and
  the honest record is that the cards' intent (an AI coding environment driving
  the work) was met with other tools.
- Everything the AI produced was reviewed by running it: every feature in the
  README has a test, a live check, or both.

## Where it could go next

1. Replace the free Gemini key with a paid one, or add a request queue with
   retries, so quota spikes stop reaching the user.
2. Email verification and password reset.
3. Real place data (opening hours, prices, distances) instead of model estimates.
4. Collaborative trips: more than one account editing the same plan.
5. A share link that can be revoked from the UI, and expiring links.
