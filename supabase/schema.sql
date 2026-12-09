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

-- --- accounts (added with authentication) ---------------------------------
-- One row per account. Only the PBKDF2 hash is stored, never the password.
-- Trips carry the owning account id, and the API filters every query by it.
-- See supabase/migrate_users.sql for the same change applied to a database
-- that already had the trips table.
create table if not exists public.users (
  id            text primary key,
  name          text        not null,
  email         text        not null unique,
  password_hash text        not null,
  created_at    timestamptz not null default now()
);

alter table public.trips add column if not exists user_id text references public.users(id) on delete cascade;
create index if not exists trips_user_id_idx on public.trips (user_id, created_at desc);

alter table public.users enable row level security;
