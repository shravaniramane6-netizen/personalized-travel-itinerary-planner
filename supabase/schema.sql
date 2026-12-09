-- Supabase schema for the Personalized Travel Itinerary Planner.
-- Run in the Supabase SQL editor once per project.
-- The backend talks to this table through PostgREST with the service role key,
-- so Row Level Security stays on and no anon policy is granted.

create table if not exists public.trips (
  id            text primary key,
  destination   text        not null,
  start_date    date        not null,
  end_date      date        not null,
  title         text        not null,
  preferences   jsonb       not null,
  itinerary     jsonb       not null,
  share_token   text unique,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists trips_created_at_idx on public.trips (created_at desc);
create index if not exists trips_share_token_idx on public.trips (share_token);

alter table public.trips enable row level security;
-- No policies on purpose: only the service role key (server side) may read or write.

-- Keep updated_at honest even if a client forgets to set it.
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trips_touch_updated_at on public.trips;
create trigger trips_touch_updated_at
before update on public.trips
for each row execute function public.touch_updated_at();
