# Supabase backend

Contents:
- `migrations/` SQL, applied in file-name order. 1: tables. 2: security (RLS, grants, storage buckets and rules).
- `seed.sql` starter reciter names. No recordings.
- `tests/` database security tests.

## Run the tests (no Supabase account needed)

    cd supabase/tests
    npm install
    npm test

The tests run the real migrations in an embedded Postgres (PGlite) with stand-ins for Supabase's login roles and storage tables. They check that one user cannot read, change or delete another user's data or files, that nobody can make themselves an administrator, and that unpublished or unlicensed content stays hidden.

Limits of these tests: they do not run Supabase's own auth or storage servers. Re-check the same behavior once against your real project (sign up two test accounts and try to open each other's files).

## Apply to your Supabase project

1. Create a free project at supabase.com.
2. SQL Editor: paste and run `migrations/20261203000100_schema.sql`, then `20261203000200_security.sql`, then `seed.sql`.
   (Or with the Supabase CLI: `supabase link` then `supabase db push`.)
3. Add yourself as administrator. Find your user id under Authentication, Users, then in the SQL Editor run:
   `insert into public.admin_roles (user_id) values ('YOUR-USER-ID');`
4. Copy the project URL and the anon (public) key into `apps/mobile/.env`. Never put the service-role key in the app.

## Notes

- Deleting an account removes database rows automatically. Stored files are not removed automatically; an Edge Function that deletes the user's files first is planned for Phase 2b.
- Quran text, translations and recordings are not in these files. They are imported later from verified, licensed sources.
