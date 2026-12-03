import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { asAnon, asUser, createDb, supabaseDir } from './harness.mjs';

const A = '00000000-0000-4000-8000-00000000000a';
const B = '00000000-0000-4000-8000-00000000000b';
const ADMIN = '00000000-0000-4000-8000-00000000000c';
const hash = 'a'.repeat(64);

const REQUIRED_TABLES = [
  'profiles', 'surahs', 'ayahs', 'translations', 'reciters', 'recitations',
  'uploaded_qurans', 'uploaded_audios', 'playlists', 'playlist_items', 'bookmarks',
  'reading_progress', 'listening_progress', 'reading_notes', 'user_preferences',
  'admin_roles', 'content_reports',
];
const PRIVATE_TABLES = [
  'profiles', 'user_preferences', 'audio_folders', 'uploaded_qurans', 'uploaded_audios',
  'playlists', 'playlist_items', 'bookmarks', 'reading_progress', 'listening_progress',
  'reading_notes', 'favorites',
];

let db;
let reciterId;

const rows = async (sql, params) => (await db.query(sql, params)).rows;
const rls = /row-level security/;
const denied = /permission denied/;
const check = /check constraint/;
const fk = /foreign key constraint/;

const pdf = (user, name, extra = {}) =>
  rows(
    `insert into uploaded_qurans (user_id, title, kind, storage_path, size_bytes, sha256)
     values ($1, $2, 'pashto', $3, 1000, $4) returning id`,
    [user, name, extra.path ?? `${user}/${name}.pdf`, hash],
  );

const audio = (user, name, status = 'private') =>
  rows(
    `insert into uploaded_audios (user_id, title, storage_path, size_bytes, submission_status)
     values ($1, $2, $3, 1000, $4) returning id`,
    [user, name, `${user}/${name}.mp3`, status],
  );

before(async () => {
  db = await createDb();
  // Test fixtures (placeholders, not real Quran data).
  await db.exec(`
    insert into surahs (id, name_arabic, name_transliterated, name_english, ayah_count)
      values (1, 'test', 'Test One', 'Test One', 3), (2, 'test', 'Test Two', 'Test Two', 5);
    insert into auth.users (id) values ('${A}'), ('${B}'), ('${ADMIN}');
    insert into admin_roles (user_id, role) values ('${ADMIN}', 'admin');
  `);
  reciterId = (await rows(`select id from reciters where slug = 'saud-al-shuraim'`))[0].id;
});

describe('schema and seed', () => {
  it('has every table the brief asks for', async () => {
    const have = (await rows(`select tablename from pg_tables where schemaname = 'public'`)).map((r) => r.tablename);
    for (const t of REQUIRED_TABLES) assert.ok(have.includes(t), `missing table ${t}`);
  });

  it('has Row Level Security switched on for every public table', async () => {
    const off = await rows(
      `select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`,
    );
    assert.deepEqual(off, []);
  });

  it('seeds exactly the reciters listed in the app', async () => {
    const source = readFileSync(join(supabaseDir, '../apps/mobile/src/data/reciters.ts'), 'utf8');
    const appIds = [...source.matchAll(/id: '([a-z-]+)'/g)].map((m) => m[1]).sort();
    const dbIds = (await rows(`select slug from reciters`)).map((r) => r.slug).sort();
    assert.ok(appIds.length >= 14);
    assert.deepEqual(dbIds, appIds);
  });

  it('seeds no recordings', async () => {
    assert.equal((await rows(`select count(*)::int as n from recitations`))[0].n, 0);
  });

  it('creates a profile and preferences row for each new account', async () => {
    assert.equal((await rows(`select 1 from profiles where user_id = $1`, [A])).length, 1);
    assert.equal((await rows(`select 1 from user_preferences where user_id = $1`, [A])).length, 1);
  });
});

describe('visitors who are not signed in', () => {
  it('can read the reciter catalog', async () => {
    const r = await asAnon(db, () => rows(`select slug from reciters`));
    assert.equal(r.length, 14);
  });

  it('cannot read any private table', async () => {
    for (const t of [...PRIVATE_TABLES, 'admin_roles', 'content_reports']) {
      await asAnon(db, () => assert.rejects(rows(`select * from ${t}`), denied, t));
    }
  });

  it('cannot change public content', async () => {
    await asAnon(db, () =>
      assert.rejects(rows(`insert into reciters (slug, name_en, name_ar) values ('x-y', 'X', 'x')`), denied));
  });

  it('see only published recordings', async () => {
    await db.exec(`
      insert into recitations (reciter_id, surah_id, audio_url, source_name, license, is_published)
        values ('${reciterId}', 1, 'https://example.test/1.mp3', 'fixture', 'fixture license', true);
      insert into recitations (reciter_id, surah_id, audio_url, source_name, is_published)
        values ('${reciterId}', 2, 'https://example.test/2.mp3', 'fixture', false);
    `);
    const r = await asAnon(db, () => rows(`select surah_id from recitations`));
    assert.deepEqual(r.map((x) => x.surah_id), [1]);
  });

  it('cannot publish a recording that has no license', async () => {
    await assert.rejects(
      db.exec(`insert into recitations (reciter_id, surah_id, audio_url, source_name, is_published)
               values ('${reciterId}', 1, 'https://example.test/3.mp3', 'nolicense', true)`),
      check,
    );
  });

  it('cannot use a non-https audio address', async () => {
    await assert.rejects(
      db.exec(`insert into recitations (reciter_id, surah_id, audio_url, source_name)
               values ('${reciterId}', 1, 'http://example.test/4.mp3', 'plain')`),
      check,
    );
  });

  it('see Arabic text and translations only from published editions', async () => {
    await db.exec(`
      insert into quran_editions (id, identifier, name, source_name, source_url, license, is_published) values
        ('11111111-1111-4111-8111-111111111111', 'pub', 'Published fixture', 'fixture', 'https://example.test', 'fixture', true),
        ('22222222-2222-4222-8222-222222222222', 'draft', 'Draft fixture', 'fixture', null, 'fixture', false);
      insert into ayahs (edition_id, surah_id, ayah_number, text_arabic) values
        ('11111111-1111-4111-8111-111111111111', 1, 1, 'fixture text'),
        ('22222222-2222-4222-8222-222222222222', 1, 1, 'fixture text');
    `);
    const r = await asAnon(db, () => rows(`select edition_id from ayahs`));
    assert.deepEqual(r.map((x) => x.edition_id), ['11111111-1111-4111-8111-111111111111']);
  });

  it('cannot publish an edition that has no source address', async () => {
    await assert.rejects(
      db.exec(`insert into translation_editions (identifier, language, name, source_name, license, is_published)
               values ('bad', 'ps', 'Bad', 'x', 'x', true)`),
      check,
    );
  });
});

describe('private library isolation between users', () => {
  it('lets the owner read their own PDF record and hides it from another user', async () => {
    await asUser(db, A, () => pdf(A, 'mine'));
    assert.equal((await asUser(db, A, () => rows(`select 1 from uploaded_qurans`))).length, 1);
    assert.equal((await asUser(db, B, () => rows(`select 1 from uploaded_qurans`))).length, 0);
  });

  it('stops another user from changing or deleting it', async () => {
    const upd = await asUser(db, B, () => rows(`update uploaded_qurans set title = 'hacked' returning id`));
    const del = await asUser(db, B, () => rows(`delete from uploaded_qurans returning id`));
    assert.equal(upd.length, 0);
    assert.equal(del.length, 0);
    const still = await rows(`select title from uploaded_qurans where user_id = $1`, [A]);
    assert.deepEqual(still.map((x) => x.title), ['mine']);
  });

  it('stops a user from creating rows in someone else\'s name', async () => {
    await asUser(db, B, () => assert.rejects(pdf(A, 'forged'), rls));
  });

  it('forces the stored file path into the owner\'s own folder', async () => {
    await asUser(db, A, () => assert.rejects(pdf(A, 'sneaky', { path: `${B}/sneaky.pdf` }), check));
  });

  it('accepts only PDFs within the size limit', async () => {
    await asUser(db, A, async () => {
      await assert.rejects(
        rows(`insert into uploaded_qurans (user_id, title, storage_path, size_bytes, mime_type)
              values ($1, 't', $2, 10, 'text/html')`, [A, `${A}/x.html`]), check);
      await assert.rejects(
        rows(`insert into uploaded_qurans (user_id, title, storage_path, size_bytes)
              values ($1, 't', $2, 524288001)`, [A, `${A}/big.pdf`]), check);
    });
  });

  it('keeps the owner\'s favorites, notes, progress and bookmarks private', async () => {
    await asUser(db, A, async () => {
      await rows(`insert into reading_notes (user_id, surah_id, ayah_number, body) values ($1, 1, 1, 'note')`, [A]);
      await rows(`insert into favorites (user_id, kind, surah_id) values ($1, 'surah', 1)`, [A]);
      await rows(`insert into reading_progress (user_id, source, surah_id, ayah_number) values ($1, 'quran', 1, 2)`, [A]);
      await rows(`insert into bookmarks (user_id, kind, surah_id, ayah_number) values ($1, 'ayah', 1, 2)`, [A]);
    });
    for (const t of ['reading_notes', 'favorites', 'reading_progress', 'bookmarks']) {
      assert.equal((await asUser(db, B, () => rows(`select 1 from ${t}`))).length, 0, t);
    }
  });

  it('rejects a bookmark whose fields do not match its kind', async () => {
    await asUser(db, A, () =>
      assert.rejects(
        rows(`insert into bookmarks (user_id, kind, surah_id, ayah_number, page)
              values ($1, 'ayah', 1, 3, 9)`, [A]), check));
  });

  it('rejects a page bookmark on someone else\'s PDF', async () => {
    const [{ id }] = await asUser(db, B, () => pdf(B, 'bs-book'));
    await asUser(db, A, () =>
      assert.rejects(
        rows(`insert into bookmarks (user_id, kind, uploaded_quran_id, page)
              values ($1, 'pdf_page', $2, 3)`, [A, id]), fk));
  });

  it('rejects putting someone else\'s audio or playlist into your own playlist', async () => {
    const [{ id: audioA }] = await asUser(db, A, () => audio(A, 'as-audio'));
    const [{ id: listA }] = await asUser(db, A, () =>
      rows(`insert into playlists (user_id, name) values ($1, 'A list') returning id`, [A]));
    const [{ id: listB }] = await asUser(db, B, () =>
      rows(`insert into playlists (user_id, name) values ($1, 'B list') returning id`, [B]));
    await asUser(db, B, async () => {
      await assert.rejects(
        rows(`insert into playlist_items (playlist_id, user_id, position, item_type, uploaded_audio_id)
              values ($1, $2, 0, 'uploaded_audio', $3)`, [listB, B, audioA]), fk);
      await assert.rejects(
        rows(`insert into playlist_items (playlist_id, user_id, position, item_type, uploaded_audio_id)
              values ($1, $2, 0, 'uploaded_audio', $3)`, [listA, B, audioA]), fk);
      await assert.rejects(
        rows(`insert into playlist_items (playlist_id, user_id, position, item_type, uploaded_audio_id)
              values ($1, $2, 0, 'uploaded_audio', $3)`, [listA, A, audioA]), rls);
    });
    await asUser(db, A, async () => {
      const ok = await rows(
        `insert into playlist_items (playlist_id, user_id, position, item_type, uploaded_audio_id)
         values ($1, $2, 0, 'uploaded_audio', $3) returning id`, [listA, A, audioA]);
      assert.equal(ok.length, 1);
    });
  });

  it('removes all of a user\'s data when the account is deleted', async () => {
    const D = '00000000-0000-4000-8000-0000000000dd';
    await db.exec(`insert into auth.users (id) values ('${D}')`);
    await asUser(db, D, async () => {
      await pdf(D, 'gone');
      await rows(`insert into audio_folders (user_id, name) values ($1, 'f')`, [D]);
    });
    await db.exec(`delete from auth.users where id = '${D}'`);
    for (const t of ['uploaded_qurans', 'audio_folders', 'profiles', 'user_preferences']) {
      assert.equal((await rows(`select 1 from ${t} where user_id = $1`, [D])).length, 0, t);
    }
  });
});

describe('administrator rights cannot be gained from the app', () => {
  it('lets a normal user see no admin rows and be recognised as not an admin', async () => {
    assert.equal((await asUser(db, A, () => rows(`select 1 from admin_roles`))).length, 0);
    assert.equal((await asUser(db, A, () => rows(`select public.is_admin() as a`)))[0].a, false);
  });

  it('lets an administrator see only their own admin row', async () => {
    assert.equal((await asUser(db, ADMIN, () => rows(`select 1 from admin_roles`))).length, 1);
    assert.equal((await asUser(db, ADMIN, () => rows(`select public.is_admin() as a`)))[0].a, true);
  });

  it('refuses every attempt to create, change or remove an admin', async () => {
    await asUser(db, A, async () => {
      await assert.rejects(rows(`insert into admin_roles (user_id) values ($1)`, [A]), denied);
      await assert.rejects(rows(`update admin_roles set role = 'admin'`), denied);
      await assert.rejects(rows(`delete from admin_roles`), denied);
    });
    await asUser(db, ADMIN, () =>
      assert.rejects(rows(`insert into admin_roles (user_id) values ($1)`, [B]), denied));
  });
});

describe('public content management', () => {
  it('blocks normal users from adding or editing reciters and recordings', async () => {
    await asUser(db, A, async () => {
      await assert.rejects(rows(`insert into reciters (slug, name_en, name_ar) values ('x-y', 'X', 'x')`), rls);
      const upd = await rows(`update reciters set name_en = 'Hacked' returning id`);
      assert.equal(upd.length, 0);
      await assert.rejects(
        rows(`insert into recitations (reciter_id, surah_id, audio_url, source_name)
              values ($1, 1, 'https://example.test/z.mp3', 'x')`, [reciterId]), rls);
    });
  });

  it('lets an administrator add a reciter, a recording and an ayah', async () => {
    await asUser(db, ADMIN, async () => {
      const r = await rows(`insert into reciters (slug, name_en, name_ar) values ('test-reciter', 'Test', 't') returning id`);
      assert.equal(r.length, 1);
      const rec = await rows(
        `insert into recitations (reciter_id, surah_id, audio_url, source_name, license, is_published)
         values ($1, 2, 'https://example.test/ok.mp3', 'fixture', 'fixture license', true) returning id`, [r[0].id]);
      assert.equal(rec.length, 1);
      const ay = await rows(
        `insert into ayahs (edition_id, surah_id, ayah_number, text_arabic)
         values ('11111111-1111-4111-8111-111111111111', 1, 2, 'fixture text') returning id`);
      assert.equal(ay.length, 1);
    });
  });

  it('lets an administrator see drafts that visitors cannot', async () => {
    const adminSees = (await asUser(db, ADMIN, () => rows(`select 1 from quran_editions`))).length;
    const anonSees = (await asAnon(db, () => rows(`select 1 from quran_editions`))).length;
    assert.equal(adminSees, 2);
    assert.equal(anonSees, 1);
  });

  it('lets any signed-in user file a report, but only as themselves', async () => {
    await asUser(db, A, async () => {
      const ok = await rows(
        `insert into content_reports (reporter_id, target_type, target_id, reason)
         values ($1, 'recitation', $2, 'wrong audio') returning id`, [A, reciterId]);
      assert.equal(ok.length, 1);
      await assert.rejects(
        rows(`insert into content_reports (reporter_id, target_type, target_id, reason)
              values ($1, 'recitation', $2, 'forged')`, [B, reciterId]), rls);
    });
    assert.equal((await asUser(db, B, () => rows(`select 1 from content_reports`))).length, 0);
    assert.equal((await asUser(db, ADMIN, () => rows(`select 1 from content_reports`))).length, 1);
  });
});

describe('submitting audio for public publication', () => {
  let pendingId;
  let privateId;

  it('lets the owner ask for publication but not approve their own audio', async () => {
    [{ id: privateId }] = await asUser(db, A, () => audio(A, 'stay-private'));
    [{ id: pendingId }] = await asUser(db, A, () => audio(A, 'please-publish'));
    await asUser(db, A, async () => {
      const ok = await rows(`update uploaded_audios set submission_status = 'pending' where id = $1 returning id`, [pendingId]);
      assert.equal(ok.length, 1);
      await assert.rejects(
        rows(`update uploaded_audios set submission_status = 'approved' where id = $1`, [pendingId]), /administrator/);
      await assert.rejects(audio(A, 'sneaky-approved', 'approved'), /start private/);
    });
  });

  it('shows administrators submitted audio but never private audio', async () => {
    const seen = (await asUser(db, ADMIN, () => rows(`select id from uploaded_audios`))).map((r) => r.id);
    assert.ok(seen.includes(pendingId));
    assert.ok(!seen.includes(privateId));
  });

  it('lets an administrator approve, after which the owner cannot undo it', async () => {
    const ok = await asUser(db, ADMIN, () =>
      rows(`update uploaded_audios set submission_status = 'approved' where id = $1 returning id`, [pendingId]));
    assert.equal(ok.length, 1);
    await asUser(db, A, async () => {
      const t = await rows(`update uploaded_audios set title = 'renamed' where id = $1 returning id`, [pendingId]);
      assert.equal(t.length, 1);
      await assert.rejects(
        rows(`update uploaded_audios set submission_status = 'private' where id = $1`, [pendingId]), /administrator/);
    });
  });
});

describe('file storage rules', () => {
  // Each rule is tested on its own: no RETURNING and no WHERE clause, so the
  // read rule cannot hide a broken insert, update or delete rule.
  const put = (bucket, name) =>
    db.query(`insert into storage.objects (bucket_id, name) values ($1, $2)`, [bucket, name]);
  const touchAll = () => db.query(`update storage.objects set owner = null`);
  const deleteAll = () => db.query(`delete from storage.objects`);
  const visible = async (bucket) =>
    (await rows(`select name from storage.objects where bucket_id = $1`, [bucket])).map((r) => r.name);

  it('configures private buckets with type and size limits', async () => {
    const b = Object.fromEntries((await rows(`select * from storage.buckets`)).map((x) => [x.id, x]));
    assert.equal(b['user-pdfs'].public, false);
    assert.deepEqual(b['user-pdfs'].allowed_mime_types, ['application/pdf']);
    assert.equal(Number(b['user-pdfs'].file_size_limit), 524288000);
    assert.equal(b['user-audio'].public, false);
    assert.equal(b['public-media'].public, true);
  });

  it('lets a user store files only in their own folder', async () => {
    await asUser(db, A, async () => {
      await put('user-pdfs', `${A}/quran.pdf`);
      await put('user-audio', `${A}/talk.mp3`);
      assert.deepEqual(await visible('user-pdfs'), [`${A}/quran.pdf`]);
      await assert.rejects(put('user-pdfs', `${B}/quran.pdf`), rls);
      await assert.rejects(put('user-audio', `${B}/talk.mp3`), rls);
      await assert.rejects(put('user-pdfs', 'quran.pdf'), rls);
    });
  });

  it('hides a user\'s files from other users and from visitors', async () => {
    assert.deepEqual(await asUser(db, B, () => visible('user-pdfs')), []);
    assert.deepEqual(await asAnon(db, () => visible('user-pdfs')), []);
  });

  it('stops another user from replacing a file, but not the owner', async () => {
    assert.equal((await asUser(db, B, touchAll)).affectedRows, 0);
    assert.ok((await asUser(db, A, touchAll)).affectedRows >= 2);
  });

  it('stops another user from deleting a file', async () => {
    assert.equal((await asUser(db, B, deleteAll)).affectedRows, 0);
    assert.equal((await rows(`select 1 from storage.objects where bucket_id = 'user-pdfs'`)).length, 1);
  });

  it('lets the owner delete their own file', async () => {
    await asUser(db, A, () => put('user-pdfs', `${A}/temp.pdf`));
    const gone = await asUser(db, A, () => db.query(`delete from storage.objects where name = $1`, [`${A}/temp.pdf`]));
    assert.equal(gone.affectedRows, 1);
  });

  it('lets an administrator open submitted audio files but not private ones', async () => {
    await db.exec(`
      insert into storage.objects (bucket_id, name) values
        ('user-audio', '${A}/please-publish.mp3'),
        ('user-audio', '${A}/stay-private.mp3');
    `);
    const names = await asUser(db, ADMIN, () => visible('user-audio'));
    assert.deepEqual(names, [`${A}/please-publish.mp3`]);
  });

  it('lets anyone read public media but only administrators add to it', async () => {
    await asUser(db, ADMIN, () => put('public-media', 'reciters/test.png'));
    await asUser(db, A, () => assert.rejects(put('public-media', 'reciters/evil.png'), rls));
    assert.deepEqual(await asAnon(db, () => visible('public-media')), ['reciters/test.png']);
  });
});
