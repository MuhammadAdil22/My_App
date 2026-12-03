-- QURAN CLOUD, migration 1: tables, constraints, indexes, triggers.
-- Two zones in one schema:
--   PUBLIC CONTENT  (surahs, editions, ayahs, translations, reciters, recitations, ...)
--   PRIVATE USER DATA (every row has user_id and is owned by exactly one user)
-- Row Level Security and grants are in migration 2.
--
-- Quran text and translations are NOT in this file. They are imported in
-- Phase 3 from verified datasets, with the edition and source recorded.

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

-- Sets updated_at to now() unless the client sent its own newer value
-- (offline sync keeps the device timestamp so "last write wins" is stable).
create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  if new.updated_at is not distinct from old.updated_at then
    new.updated_at = now();
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- PUBLIC CONTENT
-- ---------------------------------------------------------------------------

create table public.surahs (
  id smallint primary key check (id between 1 and 114),
  name_arabic text not null,
  name_transliterated text not null,
  name_english text not null,
  revelation_place text check (revelation_place in ('makkah', 'madinah')),
  ayah_count smallint not null check (ayah_count > 0),
  created_at timestamptz not null default now()
);

-- Which Arabic text edition a set of ayahs belongs to, and where it came from.
create table public.quran_editions (
  id uuid primary key default gen_random_uuid(),
  identifier text not null unique,
  name text not null,
  source_name text not null,
  source_url text,
  license text not null,
  checksum_sha256 text check (checksum_sha256 ~ '^[0-9a-f]{64}$'),
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Nothing is published without a stated source and license.
  check (not is_published or (source_url is not null and length(trim(license)) > 0))
);

create table public.ayahs (
  id bigint generated always as identity primary key,
  edition_id uuid not null references public.quran_editions (id) on delete cascade,
  surah_id smallint not null references public.surahs (id),
  ayah_number smallint not null check (ayah_number >= 1),
  text_arabic text not null check (length(trim(text_arabic)) > 0),
  juz smallint check (juz between 1 and 30),
  hizb_quarter smallint check (hizb_quarter between 1 and 240),
  page smallint check (page >= 1),
  sajdah boolean not null default false,
  unique (edition_id, surah_id, ayah_number)
);
create index ayahs_surah_idx on public.ayahs (surah_id, ayah_number);
create index ayahs_juz_idx on public.ayahs (juz);
create index ayahs_page_idx on public.ayahs (page);
-- Basic full-text index. Phase 3 adds a normalised column for Arabic search.
create index ayahs_fts_idx on public.ayahs using gin (to_tsvector('simple', text_arabic));

create table public.translation_editions (
  id uuid primary key default gen_random_uuid(),
  identifier text not null unique,
  language text not null check (language in ('en', 'ur', 'ps')),
  name text not null,
  translator text,
  source_name text not null,
  source_url text,
  license text not null,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (not is_published or (source_url is not null and length(trim(license)) > 0))
);

-- Translations are keyed by surah and ayah number, not by an ayah row, so a
-- translation works with any Arabic edition and user bookmarks stay valid.
create table public.translations (
  id bigint generated always as identity primary key,
  edition_id uuid not null references public.translation_editions (id) on delete cascade,
  surah_id smallint not null references public.surahs (id),
  ayah_number smallint not null check (ayah_number >= 1),
  text text not null check (length(trim(text)) > 0),
  unique (edition_id, surah_id, ayah_number)
);
create index translations_lookup_idx on public.translations (surah_id, ayah_number);
create index translations_fts_idx on public.translations using gin (to_tsvector('simple', text));

create table public.reciters (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z]+(-[a-z]+)*$'),
  name_en text not null,
  name_ar text not null,
  country_code text check (country_code ~ '^[A-Z]{2}$'),
  biography text,
  image_url text check (image_url is null or image_url ~ '^https://'),
  image_license text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- A picture is shown only when its license is recorded.
  check (image_url is null or length(trim(coalesce(image_license, ''))) > 0)
);

create table public.recitations (
  id uuid primary key default gen_random_uuid(),
  reciter_id uuid not null references public.reciters (id) on delete cascade,
  surah_id smallint not null references public.surahs (id),
  audio_url text not null check (audio_url ~ '^https://'),
  source_name text not null,
  source_url text,
  license text,
  bitrate_kbps integer check (bitrate_kbps > 0),
  duration_seconds integer check (duration_seconds > 0),
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (reciter_id, surah_id, source_name),
  -- No recording goes public without a recorded license.
  check (not is_published or length(trim(coalesce(license, ''))) > 0)
);
create index recitations_reciter_idx on public.recitations (reciter_id);
create index recitations_surah_idx on public.recitations (surah_id);

-- Ayah timings for Follow Along. Only rows imported from a stated source;
-- timings are never generated.
create table public.recitation_segments (
  recitation_id uuid not null references public.recitations (id) on delete cascade,
  ayah_number smallint not null check (ayah_number >= 1),
  start_ms integer not null check (start_ms >= 0),
  end_ms integer not null,
  source_name text not null,
  primary key (recitation_id, ayah_number),
  check (end_ms > start_ms)
);

create table public.public_playlists (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 1 and 200),
  description text,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.public_playlist_items (
  playlist_id uuid not null references public.public_playlists (id) on delete cascade,
  position integer not null check (position >= 0),
  recitation_id uuid not null references public.recitations (id) on delete cascade,
  primary key (playlist_id, position)
);

-- Administrators. Rows are written only by the database owner or the
-- service role. No app user can ever create one (see migration 2).
create table public.admin_roles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'admin' check (role in ('admin')),
  granted_by uuid references auth.users (id) on delete set null,
  granted_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- PRIVATE USER DATA
-- ---------------------------------------------------------------------------

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (length(display_name) <= 100),
  avatar_path text,
  language text not null default 'en' check (language in ('en', 'ur', 'ps', 'ar')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  theme text not null default 'system' check (theme in ('system', 'light', 'dark')),
  arabic_font_size smallint not null default 28 check (arabic_font_size between 12 and 60),
  translation_font_size smallint not null default 16 check (translation_font_size between 10 and 40),
  default_translation_edition_id uuid references public.translation_editions (id) on delete set null,
  default_reciter_id uuid references public.reciters (id) on delete set null,
  daily_goal_ayahs smallint not null default 10 check (daily_goal_ayahs >= 0),
  reminder_time time,
  updated_at timestamptz not null default now()
);

create table public.audio_folders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, name),
  unique (id, user_id)
);

-- Personal Quran PDFs. The original file is stored untouched in the private
-- bucket; this row holds only metadata and the SHA-256 taken at upload time.
create table public.uploaded_qurans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 200),
  kind text not null default 'other' check (kind in ('arabic', 'pashto', 'urdu', 'english', 'other')),
  storage_path text not null unique,
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 524288000),
  page_count integer check (page_count > 0),
  mime_type text not null default 'application/pdf' check (mime_type = 'application/pdf'),
  sha256 text check (sha256 ~ '^[0-9a-f]{64}$'),
  last_page integer not null default 1 check (last_page >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (id, user_id),
  -- The file must live in the owner's own folder.
  check (storage_path like (user_id::text || '/%'))
);
create index uploaded_qurans_user_idx on public.uploaded_qurans (user_id, updated_at);

create table public.uploaded_audios (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 200),
  surah_id smallint references public.surahs (id),
  reciter_name text check (length(reciter_name) <= 200),
  description text check (length(description) <= 2000),
  folder_id uuid,
  storage_path text not null unique,
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 209715200),
  duration_seconds integer check (duration_seconds > 0),
  mime_type text not null default 'audio/mpeg' check (mime_type in ('audio/mpeg', 'audio/mp3')),
  submission_status text not null default 'private'
    check (submission_status in ('private', 'pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (id, user_id),
  foreign key (folder_id, user_id) references public.audio_folders (id, user_id) on delete set null (folder_id),
  check (storage_path like (user_id::text || '/%'))
);
create index uploaded_audios_user_idx on public.uploaded_audios (user_id, updated_at);
create index uploaded_audios_status_idx on public.uploaded_audios (submission_status)
  where submission_status <> 'private';

create table public.playlists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (id, user_id)
);
create index playlists_user_idx on public.playlists (user_id, updated_at);

-- Composite foreign keys make it impossible to put another user's playlist or
-- audio into your own playlist, even with a crafted request.
create table public.playlist_items (
  id uuid primary key default gen_random_uuid(),
  playlist_id uuid not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  position integer not null check (position >= 0),
  item_type text not null check (item_type in ('recitation', 'uploaded_audio')),
  recitation_id uuid references public.recitations (id) on delete cascade,
  uploaded_audio_id uuid,
  created_at timestamptz not null default now(),
  foreign key (playlist_id, user_id) references public.playlists (id, user_id) on delete cascade,
  foreign key (uploaded_audio_id, user_id) references public.uploaded_audios (id, user_id) on delete cascade,
  unique (playlist_id, position) deferrable initially deferred,
  check (
    (item_type = 'recitation' and recitation_id is not null and uploaded_audio_id is null)
    or (item_type = 'uploaded_audio' and uploaded_audio_id is not null and recitation_id is null)
  )
);
create index playlist_items_playlist_idx on public.playlist_items (playlist_id, position);

create table public.bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('ayah', 'pdf_page')),
  surah_id smallint references public.surahs (id),
  ayah_number smallint check (ayah_number >= 1),
  uploaded_quran_id uuid,
  page integer check (page >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (uploaded_quran_id, user_id) references public.uploaded_qurans (id, user_id) on delete cascade,
  check (
    (kind = 'ayah' and surah_id is not null and ayah_number is not null
       and uploaded_quran_id is null and page is null)
    or (kind = 'pdf_page' and uploaded_quran_id is not null and page is not null
       and surah_id is null and ayah_number is null)
  )
);
create unique index bookmarks_ayah_uniq on public.bookmarks (user_id, surah_id, ayah_number)
  where kind = 'ayah' and deleted_at is null;
create unique index bookmarks_page_uniq on public.bookmarks (user_id, uploaded_quran_id, page)
  where kind = 'pdf_page' and deleted_at is null;
create index bookmarks_user_idx on public.bookmarks (user_id, updated_at);

-- One "last read" row for the Quran reader, and one per personal PDF.
create table public.reading_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  source text not null check (source in ('quran', 'pdf')),
  surah_id smallint references public.surahs (id),
  ayah_number smallint check (ayah_number >= 1),
  uploaded_quran_id uuid,
  page integer check (page >= 1),
  device_id text,
  updated_at timestamptz not null default now(),
  foreign key (uploaded_quran_id, user_id) references public.uploaded_qurans (id, user_id) on delete cascade,
  check (
    (source = 'quran' and surah_id is not null and ayah_number is not null and uploaded_quran_id is null)
    or (source = 'pdf' and uploaded_quran_id is not null and page is not null and surah_id is null)
  )
);
create unique index reading_progress_quran_uniq on public.reading_progress (user_id) where source = 'quran';
create unique index reading_progress_pdf_uniq on public.reading_progress (user_id, uploaded_quran_id)
  where source = 'pdf';

create table public.listening_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  item_type text not null check (item_type in ('recitation', 'uploaded_audio')),
  recitation_id uuid references public.recitations (id) on delete cascade,
  uploaded_audio_id uuid,
  position_ms bigint not null default 0 check (position_ms >= 0),
  device_id text,
  last_played_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (uploaded_audio_id, user_id) references public.uploaded_audios (id, user_id) on delete cascade,
  check (
    (item_type = 'recitation' and recitation_id is not null and uploaded_audio_id is null)
    or (item_type = 'uploaded_audio' and uploaded_audio_id is not null and recitation_id is null)
  )
);
create unique index listening_progress_recitation_uniq on public.listening_progress (user_id, recitation_id)
  where item_type = 'recitation';
create unique index listening_progress_audio_uniq on public.listening_progress (user_id, uploaded_audio_id)
  where item_type = 'uploaded_audio';
create index listening_progress_recent_idx on public.listening_progress (user_id, last_played_at desc);

create table public.reading_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  surah_id smallint not null references public.surahs (id),
  ayah_number smallint not null check (ayah_number >= 1),
  body text not null check (length(body) between 1 and 5000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index reading_notes_user_idx on public.reading_notes (user_id, surah_id, ayah_number);

create table public.favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('surah', 'reciter', 'recitation')),
  surah_id smallint references public.surahs (id),
  reciter_id uuid references public.reciters (id) on delete cascade,
  recitation_id uuid references public.recitations (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (
    (kind = 'surah' and surah_id is not null and reciter_id is null and recitation_id is null)
    or (kind = 'reciter' and reciter_id is not null and surah_id is null and recitation_id is null)
    or (kind = 'recitation' and recitation_id is not null and surah_id is null and reciter_id is null)
  )
);
create unique index favorites_surah_uniq on public.favorites (user_id, surah_id)
  where kind = 'surah' and deleted_at is null;
create unique index favorites_reciter_uniq on public.favorites (user_id, reciter_id)
  where kind = 'reciter' and deleted_at is null;
create unique index favorites_recitation_uniq on public.favorites (user_id, recitation_id)
  where kind = 'recitation' and deleted_at is null;

create table public.content_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references auth.users (id) on delete set null,
  target_type text not null check (target_type in ('uploaded_audio', 'recitation', 'reciter', 'translation_edition')),
  target_id uuid not null,
  reason text not null check (length(reason) between 3 and 2000),
  status text not null default 'open' check (status in ('open', 'reviewing', 'resolved', 'dismissed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index content_reports_status_idx on public.content_reports (status, created_at);

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

-- updated_at on every table that has the column.
do $$
declare r record;
begin
  for r in
    select table_name from information_schema.columns
    where table_schema = 'public' and column_name = 'updated_at'
  loop
    execute format(
      'create trigger set_updated_at before update on public.%I
         for each row execute function public.set_updated_at()', r.table_name);
  end loop;
end $$;

-- Every new account gets a profile and a preferences row.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (user_id) values (new.id) on conflict do nothing;
  insert into public.user_preferences (user_id) values (new.id) on conflict do nothing;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
