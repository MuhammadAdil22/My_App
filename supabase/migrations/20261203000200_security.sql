-- QURAN CLOUD, migration 2: Row Level Security, grants and storage rules.
--
-- Rules in one place:
--   * Every table in the public schema has RLS switched on.
--   * Anonymous visitors can read PUBLISHED public content only.
--   * Signed-in users can read published public content and nothing else of
--     anyone else's. Their own private rows are reachable only through the
--     owner policy (user_id = their own id).
--   * Only an administrator can change public content.
--   * Nobody can create an administrator from the app. admin_roles has no
--     insert, update or delete grant for app roles. Add admins from the SQL
--     editor or with the service role.
--   * Private files live in private buckets, in a folder named after the owner.

-- ---------------------------------------------------------------------------
-- Admin check and the submission-status guard
-- ---------------------------------------------------------------------------

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.admin_roles
    where user_id = (select auth.uid()) and role = 'admin'
  );
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

revoke all on function public.set_updated_at() from public;
revoke all on function public.handle_new_user() from public;

-- Owners may move their own audio between private and pending (asking for
-- publication). Only an administrator can approve or reject. Server-side code
-- with no signed-in user (service role) is trusted.
create or replace function public.protect_submission_status() returns trigger
language plpgsql set search_path = public as $$
begin
  if (select auth.uid()) is null or public.is_admin() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.submission_status <> 'private' then
      raise exception 'new uploads must start private' using errcode = '42501';
    end if;
  elsif new.submission_status is distinct from old.submission_status then
    if not (
      (old.submission_status = 'private' and new.submission_status = 'pending')
      or (old.submission_status = 'pending' and new.submission_status = 'private')
    ) then
      raise exception 'only an administrator can change this status' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

create trigger protect_submission_status
  before insert or update on public.uploaded_audios
  for each row execute function public.protect_submission_status();

-- ---------------------------------------------------------------------------
-- Row Level Security on every table
-- ---------------------------------------------------------------------------

do $$
declare r record;
begin
  for r in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', r.tablename);
  end loop;
end $$;

-- Public content: readable when published, writable only by administrators.
create policy surahs_read on public.surahs
  for select to anon, authenticated using (true);

create policy quran_editions_read on public.quran_editions
  for select to anon, authenticated using (is_published);

create policy ayahs_read on public.ayahs
  for select to anon, authenticated
  using (exists (select 1 from public.quran_editions e where e.id = edition_id and e.is_published));

create policy translation_editions_read on public.translation_editions
  for select to anon, authenticated using (is_published);

create policy translations_read on public.translations
  for select to anon, authenticated
  using (exists (select 1 from public.translation_editions e where e.id = edition_id and e.is_published));

create policy reciters_read on public.reciters
  for select to anon, authenticated using (is_active);

create policy recitations_read on public.recitations
  for select to anon, authenticated using (is_published);

create policy recitation_segments_read on public.recitation_segments
  for select to anon, authenticated
  using (exists (select 1 from public.recitations r where r.id = recitation_id and r.is_published));

create policy public_playlists_read on public.public_playlists
  for select to anon, authenticated using (is_published);

create policy public_playlist_items_read on public.public_playlist_items
  for select to anon, authenticated
  using (exists (select 1 from public.public_playlists p where p.id = playlist_id and p.is_published));

do $$
declare t text;
begin
  foreach t in array array[
    'surahs', 'quran_editions', 'ayahs', 'translation_editions', 'translations',
    'reciters', 'recitations', 'recitation_segments', 'public_playlists', 'public_playlist_items'
  ] loop
    execute format(
      'create policy %I on public.%I for all to authenticated
         using (public.is_admin()) with check (public.is_admin())',
      t || '_admin_write', t);
  end loop;
end $$;

-- A user can see only their own admin row (the app uses it to show admin tools).
create policy admin_roles_self_read on public.admin_roles
  for select to authenticated using (user_id = (select auth.uid()));

-- Private data: the owner and nobody else.
do $$
declare t text;
begin
  foreach t in array array[
    'profiles', 'user_preferences', 'audio_folders', 'uploaded_qurans', 'uploaded_audios',
    'playlists', 'playlist_items', 'bookmarks', 'reading_progress', 'listening_progress',
    'reading_notes', 'favorites'
  ] loop
    execute format(
      'create policy %I on public.%I for all to authenticated
         using (user_id = (select auth.uid()))
         with check (user_id = (select auth.uid()))',
      t || '_owner', t);
  end loop;
end $$;

-- An administrator may review audio its owner has submitted for publication.
-- Audio that is still private is never visible to administrators.
create policy uploaded_audios_admin_select on public.uploaded_audios
  for select to authenticated
  using (public.is_admin() and submission_status <> 'private');
create policy uploaded_audios_admin_update on public.uploaded_audios
  for update to authenticated
  using (public.is_admin() and submission_status <> 'private')
  with check (public.is_admin());
create policy uploaded_audios_admin_delete on public.uploaded_audios
  for delete to authenticated
  using (public.is_admin() and submission_status <> 'private');

-- Reports: anyone signed in can file one and read their own; admins handle all.
create policy content_reports_insert on public.content_reports
  for insert to authenticated with check (reporter_id = (select auth.uid()));
create policy content_reports_read_own on public.content_reports
  for select to authenticated using (reporter_id = (select auth.uid()));
create policy content_reports_admin on public.content_reports
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- Grants (least privilege; RLS still applies on top)
-- ---------------------------------------------------------------------------

grant usage on schema public to anon, authenticated;
revoke all on all tables in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;

grant select on
  public.surahs, public.quran_editions, public.ayahs, public.translation_editions,
  public.translations, public.reciters, public.recitations, public.recitation_segments,
  public.public_playlists, public.public_playlist_items
to anon, authenticated;

-- Writes to public content need a signed-in session; the policies above then
-- require the administrator check.
grant insert, update, delete on
  public.surahs, public.quran_editions, public.ayahs, public.translation_editions,
  public.translations, public.reciters, public.recitations, public.recitation_segments,
  public.public_playlists, public.public_playlist_items
to authenticated;

-- Read-only for app users. No insert, update or delete grant exists.
grant select on public.admin_roles to authenticated;

grant select, insert, update, delete on
  public.profiles, public.user_preferences, public.audio_folders, public.uploaded_qurans,
  public.uploaded_audios, public.playlists, public.playlist_items, public.bookmarks,
  public.reading_progress, public.listening_progress, public.reading_notes, public.favorites
to authenticated;

grant select, insert, update on public.content_reports to authenticated;

-- ---------------------------------------------------------------------------
-- Storage buckets and policies
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('user-pdfs', 'user-pdfs', false, 524288000, array['application/pdf']),
  ('user-audio', 'user-audio', false, 209715200, array['audio/mpeg', 'audio/mp3']),
  ('public-media', 'public-media', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Private buckets: object path is {user_id}/{file}. The first folder must be
-- the signed-in user's own id for every operation.
do $$
declare b text;
begin
  foreach b in array array['user-pdfs', 'user-audio'] loop
    execute format(
      'create policy %I on storage.objects for select to authenticated
         using (bucket_id = %L and (storage.foldername(name))[1] = (select auth.uid())::text)',
      b || '_owner_select', b);
    execute format(
      'create policy %I on storage.objects for insert to authenticated
         with check (bucket_id = %L and (storage.foldername(name))[1] = (select auth.uid())::text)',
      b || '_owner_insert', b);
    execute format(
      'create policy %I on storage.objects for update to authenticated
         using (bucket_id = %L and (storage.foldername(name))[1] = (select auth.uid())::text)
         with check (bucket_id = %L and (storage.foldername(name))[1] = (select auth.uid())::text)',
      b || '_owner_update', b, b);
    execute format(
      'create policy %I on storage.objects for delete to authenticated
         using (bucket_id = %L and (storage.foldername(name))[1] = (select auth.uid())::text)',
      b || '_owner_delete', b);
  end loop;
end $$;

-- Administrators may open audio files only after the owner submitted them.
create policy user_audio_admin_review_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'user-audio'
    and public.is_admin()
    and exists (
      select 1 from public.uploaded_audios a
      where a.storage_path = storage.objects.name and a.submission_status <> 'private'
    )
  );

-- Public media (licensed reciter pictures): anyone reads, only admins write.
create policy public_media_read on storage.objects
  for select to anon, authenticated using (bucket_id = 'public-media');
create policy public_media_admin_insert on storage.objects
  for insert to authenticated with check (bucket_id = 'public-media' and public.is_admin());
create policy public_media_admin_update on storage.objects
  for update to authenticated
  using (bucket_id = 'public-media' and public.is_admin())
  with check (bucket_id = 'public-media' and public.is_admin());
create policy public_media_admin_delete on storage.objects
  for delete to authenticated using (bucket_id = 'public-media' and public.is_admin());
