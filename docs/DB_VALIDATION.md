# Database validation (Epic 7.2)

What was checked directly in Supabase Postgres, and how, so the persistence
claims are backed by the database itself and not only by the API's own answers.
No keys, connection strings, project ids or account details are reproduced here.

Run on 9 December 2026 against the production project, with read-only SQL
except for the cascade test described in section 5.

## 1. Schema

Two tables in `public`:

| Table | Purpose |
| --- | --- |
| `users` | one row per account: `id`, `name`, `email` (unique), `password_hash`, `created_at` |
| `trips` | one row per itinerary: `id`, `user_id`, `destination`, dates, `title`, `preferences` jsonb, `itinerary` jsonb, `share_token`, timestamps |

Checks:

- `information_schema.tables` lists exactly `trips` and `users`.
- `trips.user_id` is a foreign key to `users.id` with `on delete cascade`.
- Indexes present: `trips_pkey`, `trips_created_at_idx`, `trips_share_token_idx`
  plus the unique constraint on `share_token`, `trips_user_id_idx` on
  `(user_id, created_at desc)`, `users_pkey`, `users_email_key` (unique),
  `users_email_idx`.
- Trigger `trips_touch_updated_at` exists on `trips` and fires before update.

## 2. Access control at the database level

- Row Level Security is enabled on both tables (`relrowsecurity = true`).
- `pg_policies` for `public` returns **0** policies. That is deliberate: no
  anon or authenticated role can read or write either table. The only client
  is the backend, using the service role key, and the backend is where the
  per-user rule lives.

So the isolation guarantee is two layers: the API filters every query by the
signed-in user id, and the database refuses every direct client that is not the
service role.

## 3. Data present, and that every row has an owner

```
users  trips  orphan_trips
    9      5             0
```

`orphan_trips` counts rows with `user_id is null`: **0**. The trips that existed
before accounts were introduced had no owner and were deleted as part of the
migration (`supabase/migrate_users.sql`), rather than left in place.

Grouping trips by their owner (emails masked here):

| Account | Trips |
| --- | --- |
| `ri***@example.com` | 1 |
| `ka***@example.com` | 0 |
| `qa***@example.com` (test accounts, since removed) | 4 |

That table is the isolation claim at the storage level: rows carry the account
id, and the two demo accounts have their own counts.

## 4. Passwords are hashes, not passwords

```
select left(password_hash, 14), length(password_hash) from users limit 1;
pbkdf2_sha256$...  |  118
```

Every row follows the same shape: algorithm, iteration count, random salt and
digest. The plain password is never stored, and the API's user object has no
password field at all (covered by a unit test as well).

## 5. Writes, updates and deletes

**Update.** Regenerating a day rewrites `itinerary` and the trigger moves
`updated_at`:

| Trip | `created_at < updated_at` |
| --- | --- |
| trip that was regenerated | true |
| trips never edited | false |

**Share tokens.** Two trips have share links: 2 rows with a token, 2 distinct
tokens, so the unique constraint holds in practice.

**Cascade delete.** A throwaway user and one trip owned by it were inserted,
then the user row was deleted:

```
before delete: 1 trip for that user
delete from users where id = '...';   -- DELETE 1
after delete:  0 trips for that user
```

The trip disappeared with its owner, so the foreign key and cascade behave as
declared.

**Delete through the API.** Deleting a trip as its owner returned 200, and the
same id afterwards returned 404 (see `docs/TESTING.md`, cases 31 and 32). The
row count in the table drops by one each time, which is how the test accounts
and their trips were cleaned up after the pass.

## 6. What this does and does not prove

- Proves: the schema, the ownership column and its constraint, the cascade, the
  unique share token, the `updated_at` trigger, that RLS is on with no client
  policies, that passwords are hashes, and that no trip row is ownerless.
- Does not prove: anything about backups, point-in-time recovery or the free
  plan's storage limits. Those are Supabase account settings, not app behaviour.
