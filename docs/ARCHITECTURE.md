# QURAN CLOUD: Architecture and Implementation Plan

Status: planning document, written before Phase 1. Nothing below is claimed as built or tested until the matching phase report says so.

## 1. Repository layout (monorepo)

```
quran-cloud/
├── apps/
│   ├── mobile/                  # React Native + Expo (dev builds) + TypeScript
│   │   ├── app/                 # Expo Router routes
│   │   │   ├── (auth)/          # sign-in, sign-up, reset-password
│   │   │   ├── (tabs)/          # index (Home), read, listen, cloud, profile
│   │   │   ├── reader/          # surah/[id], juz/[id], page/[n]
│   │   │   ├── player/          # full-screen player, follow-along
│   │   │   └── cloud/           # pdf viewer, upload, my-audio
│   │   ├── src/
│   │   │   ├── theme/           # tokens, light/dark, typography
│   │   │   ├── i18n/            # en, ur, ps, ar strings + RTL handling
│   │   │   ├── components/      # shared UI
│   │   │   ├── features/        # reader, audio, library, sync, search, auth
│   │   │   ├── services/        # supabase client, storage, network, notifications
│   │   │   ├── db/              # local SQLite cache + offline queue
│   │   │   └── types/
│   │   └── __tests__/
│   └── admin/                   # web dashboard (Next.js or Vite), admin-only
├── supabase/
│   ├── migrations/              # ordered SQL migrations
│   ├── functions/               # Edge Functions (account deletion, signed URLs, reports)
│   ├── seed/                    # surah metadata, reciter catalog (no audio invented)
│   └── tests/                   # SQL/RLS tests
├── packages/
│   └── shared/                  # shared types and validators
├── scripts/                     # dataset import and verification scripts
├── docs/
└── .env.example
```

Layer separation: UI (app/, components) talks only to features/ hooks, features talk to services/, and services are the only code that touches Supabase, the file system or the network. The database and storage rules live in supabase/ and are enforced server-side regardless of what the client does.

## 2. Technology decisions

| Concern | Choice | Notes |
|---|---|---|
| App framework | React Native, Expo dev builds, TypeScript | Dev builds (not Expo Go) because of native audio and PDF modules |
| Routing | Expo Router | File-based, deep links for notification taps |
| Audio | react-native-track-player | Background playback, lock-screen/notification/Bluetooth controls, to be confirmed against the current maintained version in Phase 4 |
| PDF | native PDF viewer module (candidate: react-native-pdf) | Needs on-device testing with a large Pashto PDF in Phase 5 |
| Auth/DB/Storage | Supabase | RLS on every table, private buckets, signed URLs |
| Offline cache | expo-sqlite | Quran text, queued writes, cached metadata |
| Secure storage | expo-secure-store | Session tokens only |
| Uploads | tus resumable uploads to Supabase Storage | Large PDFs/MP3s, with cancel and retry |
| Notifications | expo-notifications | Daily reading goal reminders |

## 3. Database architecture (PostgreSQL, Supabase)

Two logical zones in one schema: **public content** (read-only to users, written only by admins) and **private user data** (owner-only).

### Public content zone
- `surahs` (id 1..114 PK, name_arabic, name_transliterated, name_english, revelation_place, ayah_count, juz_start)
- `quran_editions` (id, identifier, name, source_name, source_url, license, checksum_sha256, is_published): which Arabic text edition a set of ayahs belongs to. Publishing requires a source address and a license.
- `ayahs` (id PK, edition_id FK, surah_id FK, ayah_number, text_arabic, juz, hizb_quarter, page, sajdah; UNIQUE(edition_id, surah_id, ayah_number))
- `translation_editions` (id, language `en|ur|ps`, name, translator, source_name, source_url, license, edition_identifier, is_published)
- `translations` (id, edition_id FK, surah_id FK, ayah_number, text; UNIQUE(edition_id, surah_id, ayah_number)). Keyed by surah and ayah number rather than an ayah row, so bookmarks and notes stay valid whichever Arabic edition is used.
- `reciters` (id, name, slug, biography, image_url nullable, image_license, is_active)
- `recitations` (id, reciter_id FK, surah_id FK, audio_url, source_name, license, bitrate_kbps, duration_seconds, is_published; UNIQUE(reciter_id, surah_id, source_name))
- `recitation_segments` (recitation_id FK, ayah_number, start_ms, end_ms, source_name): holds Follow Along timestamps only when imported from a verified source, never generated
- `public_playlists`, `public_playlist_items`
- `admin_roles` (user_id PK FK auth.users, role, granted_by, granted_at): written only by a database owner, never by the app

### Private user zone (every row has `user_id` FK to auth.users ON DELETE CASCADE)
- `profiles` (user_id PK, display_name, avatar_path, language, created_at, updated_at)
- `user_preferences` (user_id PK, theme, arabic_font_size, translation_font_size, default_translation_edition_id, default_reciter_id, daily_goal_ayahs, reminder_time, updated_at)
- `uploaded_qurans` (id, user_id, title, kind `arabic|pashto|urdu|english|other`, storage_path, size_bytes, page_count, mime_type CHECK = application/pdf, sha256, last_page, created_at, updated_at)
- `uploaded_audios` (id, user_id, title, surah_id nullable, reciter_name, description, folder_id nullable, storage_path, size_bytes, duration_seconds, mime_type, submission_status `private|pending|approved|rejected`)
- `audio_folders` (id, user_id, name)
- `playlists` (id, user_id, name) and `playlist_items` (playlist_id FK, position, item_type `recitation|uploaded_audio`, item_id; UNIQUE(playlist_id, position))
- `bookmarks` (id, user_id, kind `ayah|pdf_page`, surah_id + ayah_number nullable, uploaded_quran_id nullable, page nullable, created_at; CHECK that the right target column is set)
- `reading_progress`, `listening_progress` (per user and target: position, updated_at, device_id; last write wins by updated_at)
- `reading_notes` (id, user_id, surah_id, ayah_number, body, updated_at)
- `favorites` (user_id, kind `surah|reciter|recitation`, target_id)
- `content_reports` (id, reporter_id, target_type, target_id, reason, status, created_at)

Every mutable table carries `created_at`/`updated_at` with a trigger, and a `deleted_at` tombstone where offline sync needs it. Indexes: FK columns, `(user_id, updated_at)` for sync pulls, trigram/GIN indexes for text search on translations, and a full-text index on Arabic text.

### Row Level Security (summary)
- Public content tables: `SELECT` for `anon` and `authenticated` where published; `INSERT/UPDATE/DELETE` only if `is_admin(auth.uid())`.
- Private tables: policies `USING (user_id = auth.uid())` and `WITH CHECK (user_id = auth.uid())` for all operations.
- `is_admin()` is a `SECURITY DEFINER` function reading `admin_roles`; no client-writable path creates admin rows.
- `content_reports`: users insert and read their own; admins read and update all.
- Account deletion runs in an Edge Function using the service-role key server-side only, removing the user's storage objects and then the auth user (cascade handles rows).

## 4. Storage

- Bucket `user-pdfs` (private), `user-audio` (private): object path `{user_id}/{uuid}.ext`. Storage RLS permits access only when `(storage.foldername(name))[1] = auth.uid()::text`.
- Bucket `public-media` (public read, admin write): reciter images with confirmed licenses.
- Limits enforced three ways: bucket `file_size_limit` and `allowed_mime_types`, client pre-validation, and a database CHECK plus a server-side magic-byte check in an Edge Function after upload.
- Private files are opened only through short-lived signed URLs. The original PDF bytes are stored untouched; a SHA-256 is recorded at upload time so integrity can be verified.

## 5. Quran data and audio sources (must be verified before use)

No Quranic text, translation or timestamp is ever generated by the AI. Candidate sources, each to be checked for current license terms and exact edition identifiers at import time:

- Arabic text: Tanzil (Uthmani) or Quran.com's verified Uthmani data. Import scripts record edition and checksum.
- Translations: English, Urdu and Pashto editions from Tanzil/Quran.com or another licensed publisher. Each edition's translator, source URL and license are stored in `translation_editions` and shown in the app. The exact Pashto edition is an open decision for the owner.
- Audio: only sources whose terms permit streaming from an app. Per-ayah or per-surah catalog (for example EveryAyah or Quran.com audio) needs a licensing check per reciter before `is_published` is set to true. Where the license is unclear, the entry is left unpublished.
- Follow Along: use verified segment data where a source provides it (Quran.com publishes verse timings for some recitations); for any recitation without it, the feature shows plain text without highlighting.

## 6. Sync and offline design

- Local SQLite mirrors Quran text and the user's metadata. Writes go to a local outbox queue, then replay to Supabase when online.
- Conflict rule: last write wins by `updated_at` per row, with tombstones for deletes.
- Reading and listening progress are saved locally on every change (debounced) so a network failure never loses position.

## 7. Phases, with what "done" means

| Phase | Scope | Verified here (sandbox) | Needs a real device or Supabase project |
|---|---|---|---|
| 1 | Structure, Android config, theme, navigation | typecheck, lint, unit tests | Visual check on phone/emulator |
| 2 | Supabase, auth, schema, RLS | SQL against a local Postgres if installable | Auth flows against a live project |
| 3 | Reader and verified datasets | import checksums, query tests | RTL rendering and fonts on device |
| 4 | Audio player, reciters | queue/state logic tests | Background playback, lock screen, Bluetooth |
| 5 | PDF upload and viewer | upload logic tests | Large Pashto PDF on device |
| 6 | MP3 upload, playlists | logic tests | Streaming on mobile data |
| 7 | Sync and offline | outbox/merge unit tests | Airplane-mode tests |
| 8 | Admin dashboard | component and policy tests | Live admin sign-in |
| 9 | Hardening and release | build config checks | Play Console, signed AAB |

The sandbox has no Android device or emulator, so anything involving real playback, notifications, Bluetooth or on-screen rendering is marked "needs device test" until you confirm it on your phone.

## 8. Decisions that need the owner

1. Which Pashto translation edition (and its license) to ship as the public default.
2. Reciter audio sources and licenses to approve for the public catalog.
3. A Supabase project (URL and anon key) for Phase 2 testing. The service-role key stays on the server side only.
4. Package name (for example `app.qurancloud`) and a Google Play developer account for Phase 9.

## Update: built-in Quran and streamed reciters (Phase 3 and 4, local-first)

- The Quran text, translations and the reciter catalogue are bundled as JSON in `apps/mobile/src/data/quran/` (see docs/QURAN_DATA_AND_AUDIO.md).
  Bookmarks, notes, last read and listening progress are saved on the phone (`qc.quran.v1`); they move to the `bookmarks`, `notes`, `reading_progress` tables when sign-in and sync (Phase 7) are built.
- Reciter audio is streamed from MP3Quran.net and never re-hosted. Not yet built: download for offline listening, verse-by-verse Follow Along (needs per-ayah audio and real timestamps), full-text search.
