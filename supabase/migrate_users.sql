-- Accounts and per-user trips. Run once in the Supabase SQL editor (or with psql)
-- on a project that already has schema.sql applied.

create table if not exists public.users (
  id            text primary key,
  name          text        not null,
  email         text        not null unique,
  password_hash text        not null,
  created_at    timestamptz not null default now()
);

-- A trip belongs to the account that created it. Old rows from before accounts
-- existed have no owner, so they are removed rather than left orphaned.
alter table public.trips add column if not exists user_id text references public.users(id) on delete cascade;
delete from public.trips where user_id is null;

create index if not exists trips_user_id_idx on public.trips (user_id, created_at desc);
create index if not exists users_email_idx on public.users (email);

alter table public.users enable row level security;
-- No policies on purpose: only the service role key (server side) may read or write.

notify pgrst, 'reload schema';
