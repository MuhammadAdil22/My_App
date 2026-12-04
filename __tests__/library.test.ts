import { CORRUPT_KEY, INDEX_KEY, createLibrary } from '@/lib/library/library';
import { LibraryError, type LibraryItem } from '@/lib/library/types';
import {
  MAX_AUDIO_BYTES,
  MAX_PDF_BYTES,
  claimsMp3,
  claimsPdf,
  defaultTitle,
  extensionOf,
  formatBytes,
  formatTime,
  looksLikeMp3,
  looksLikePdf,
} from '@/lib/library/validation';
import { MemoryPhone, mp3Bytes, pdfBytes } from '../test-utils/memoryServices';

const bytes = (...n: number[]) => new Uint8Array(n);
/** list[index], failing loudly (instead of returning undefined) if it is missing. */
function at<T>(list: readonly T[], index = 0): T {
  const value = list[index];
  if (value === undefined) throw new Error(`expected an item at position ${index}`);
  return value;
}

describe('file type checks', () => {
  it('recognises PDFs, including a little junk before the header', () => {
    expect(looksLikePdf(pdfBytes())).toBe(true);
    const junk = new Uint8Array([0, 0, 0, ...pdfBytes()]);
    expect(looksLikePdf(junk)).toBe(true);
  });

  it('rejects things that are not PDFs', () => {
    expect(looksLikePdf(new TextEncoder().encode('<html>not a pdf</html>'))).toBe(false);
    expect(looksLikePdf(bytes())).toBe(false);
    expect(looksLikePdf(bytes(0x25, 0x50, 0x44))).toBe(false);
  });

  it('recognises MP3s with and without an ID3 tag', () => {
    expect(looksLikeMp3(mp3Bytes())).toBe(true);
    expect(looksLikeMp3(bytes(0xff, 0xfb, 0x90, 0x00))).toBe(true);
  });

  it('rejects things that are not MP3s', () => {
    expect(looksLikeMp3(new TextEncoder().encode('plain text'))).toBe(false);
    expect(looksLikeMp3(bytes(0xff, 0xe0, 0, 0))).toBe(false); // reserved layer
    expect(looksLikeMp3(bytes(0xff, 0xea, 0, 0))).toBe(false); // reserved version
    expect(looksLikeMp3(bytes())).toBe(false);
  });

  it('reads the type from the name or the reported type', () => {
    expect(extensionOf('Book.PDF')).toBe('pdf');
    expect(extensionOf('noextension')).toBe('');
    expect(claimsPdf('a.pdf')).toBe(true);
    expect(claimsPdf('a.bin', 'application/pdf')).toBe(true);
    expect(claimsPdf('a.mp3')).toBe(false);
    expect(claimsMp3('a.MP3')).toBe(true);
    expect(claimsMp3('a.bin', 'audio/mpeg')).toBe(true);
    expect(claimsMp3('a.pdf')).toBe(false);
  });

  it('matches the database limits', () => {
    expect(MAX_PDF_BYTES).toBe(524288000);
    expect(MAX_AUDIO_BYTES).toBe(209715200);
  });
});

describe('display helpers', () => {
  it('builds a title from the file name', () => {
    expect(defaultTitle('Surah_Al__Baqarah.mp3')).toBe('Surah Al Baqarah');
    expect(defaultTitle('پښتو قرآن.pdf')).toBe('پښتو قرآن');
    expect(defaultTitle('.pdf')).toBe('.pdf'); // a leading dot is part of the name, not an extension
    expect(defaultTitle('   .mp3')).toBe('Untitled');
    expect(defaultTitle('x'.repeat(500) + '.pdf')).toHaveLength(200);
  });

  it('formats time and size', () => {
    expect(formatTime(0)).toBe('0:00');
    expect(formatTime(125)).toBe('2:05');
    expect(formatTime(3725)).toBe('1:02:05');
    expect(formatTime(-5)).toBe('0:00');
    expect(formatTime(Number.NaN)).toBe('0:00');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2 KB');
    expect(formatBytes(1_572_864)).toBe('1.5 MB');
  });
});

function setup() {
  const phone = new MemoryPhone();
  const library = createLibrary(phone);
  return { phone, library };
}

describe('importing files', () => {
  it('stores a Quran PDF byte for byte and tags its language', async () => {
    const { phone, library } = setup();
    const original = pdfBytes('quran');
    const picked = phone.stage('Pashto_Quran.pdf', original, 'application/pdf');
    const out = await library.importFiles('quran', [picked], { language: 'ps' });

    expect(out.failed).toEqual([]);
    expect(out.added).toHaveLength(1);
    const item = at(out.added, 0);
    expect(item).toMatchObject({
      kind: 'quran',
      title: 'Pashto Quran',
      originalName: 'Pashto_Quran.pdf',
      language: 'ps',
      mimeType: 'application/pdf',
      sizeBytes: original.length,
    });
    expect(item.path).toBe(`quran/${item.id}.pdf`);
    expect(item.sha256).toMatch(/^[0-9a-f]{64}$/);
    // The stored bytes are identical to the original, and the temporary copy is gone.
    expect(phone.disk.get(library.fileUri(item))).toEqual(original);
    expect(phone.disk.has(picked.uri)).toBe(false);
    expect(phone.libraryFiles()).toHaveLength(1);
  });

  it('stores an MP3 without a language', async () => {
    const { phone, library } = setup();
    const out = await library.importFiles('audio', [phone.stage('Fatiha.mp3', mp3Bytes(), 'audio/mpeg')]);
    expect(at(out.added, 0)).toMatchObject({ kind: 'audio', mimeType: 'audio/mpeg', title: 'Fatiha' });
    expect(at(out.added, 0).language).toBeUndefined();
    expect(at(out.added, 0).path).toMatch(/^audio\/.+\.mp3$/);
  });

  it('keeps the library after a restart', async () => {
    const { phone, library } = setup();
    await library.importFiles('book', [phone.stage('Tafsir.pdf', pdfBytes('t'))], { language: 'ur' });
    await library.update(at(library.list()).id, { title: 'Tafsir (Urdu)' });

    const reopened = createLibrary(phone);
    expect(reopened.list()).toEqual([]); // nothing until loaded
    await reopened.load();
    expect(reopened.list().map((i) => [i.kind, i.title, i.language])).toEqual([['book', 'Tafsir (Urdu)', 'ur']]);
  });

  it('adds several files in one go and reports what failed', async () => {
    const { phone, library } = setup();
    const out = await library.importFiles('audio', [
      phone.stage('one.mp3', mp3Bytes(1)),
      phone.stage('notes.txt', new TextEncoder().encode('hello')),
      phone.stage('two.mp3', mp3Bytes(2)),
    ]);
    expect(out.added.map((i) => i.title)).toEqual(['one', 'two']);
    expect(out.failed.map((f) => [f.name, f.error.code])).toEqual([['notes.txt', 'unsupported']]);
    expect(phone.libraryFiles()).toHaveLength(2);
  });

  it('rejects a file whose content does not match its name', async () => {
    const { phone, library } = setup();
    const fake = phone.stage('Quran.pdf', new TextEncoder().encode('<html>login page</html>'));
    const out = await library.importFiles('quran', [fake]);
    expect(at(out.failed, 0).error.code).toBe('unsupported');
    expect(library.list()).toEqual([]);
    expect(phone.libraryFiles()).toEqual([]);
    expect(phone.disk.has(fake.uri)).toBe(false); // temporary copy cleaned up
  });

  it('rejects an MP3 offered as a PDF and a PDF offered as audio', async () => {
    const { phone, library } = setup();
    const a = await library.importFiles('quran', [phone.stage('a.mp3', mp3Bytes())]);
    const b = await library.importFiles('audio', [phone.stage('b.pdf', pdfBytes())]);
    expect(at(a.failed, 0).error.code).toBe('unsupported');
    expect(at(b.failed, 0).error.code).toBe('unsupported');
  });

  it('rejects empty files', async () => {
    const { phone, library } = setup();
    const out = await library.importFiles('book', [phone.stage('empty.pdf', new Uint8Array())]);
    expect(at(out.failed, 0).error.code).toBe('empty');
  });

  it('rejects files over the size limit', async () => {
    const { phone, library } = setup();
    const pdf = phone.stage('huge.pdf', pdfBytes());
    const mp3 = phone.stage('huge.mp3', mp3Bytes());
    jest.spyOn(phone.files, 'size').mockImplementation(async (uri) =>
      uri === pdf.uri ? MAX_PDF_BYTES + 1 : uri === mp3.uri ? MAX_AUDIO_BYTES + 1 : 10,
    );
    const a = await library.importFiles('book', [pdf]);
    const b = await library.importFiles('audio', [mp3]);
    expect(at(a.failed, 0).error.code).toBe('too-large');
    expect(at(b.failed, 0).error.code).toBe('too-large');
  });

  it('refuses the same file twice, even under a different name or type', async () => {
    const { phone, library } = setup();
    const same = pdfBytes('same');
    await library.importFiles('quran', [phone.stage('first.pdf', same)]);
    const again = phone.stage('copy of first.pdf', same);
    const out = await library.importFiles('book', [again]);

    expect(at(out.failed, 0).error.code).toBe('duplicate');
    expect(at(out.failed, 0).error.existingTitle).toBe('first');
    expect(library.list()).toHaveLength(1);
    expect(phone.libraryFiles()).toHaveLength(1);
    expect(phone.disk.has(again.uri)).toBe(false);
  });

  it('accepts two different files that share a name', async () => {
    const { phone, library } = setup();
    const out = await library.importFiles('book', [
      phone.stage('Book.pdf', pdfBytes('x')),
      phone.stage('Book.pdf', pdfBytes('y')),
    ]);
    expect(out.added).toHaveLength(2);
    expect(new Set(out.added.map((i) => i.path)).size).toBe(2);
  });

  it('leaves nothing behind when the move fails', async () => {
    const { phone, library } = setup();
    phone.failNextMove = true;
    const out = await library.importFiles('book', [phone.stage('b.pdf', pdfBytes())]);
    expect(at(out.failed, 0).error.code).toBe('storage');
    expect(library.list()).toEqual([]);
    expect(phone.libraryFiles()).toEqual([]);
  });

  it('notices a file that arrives damaged and removes it', async () => {
    const { phone, library } = setup();
    const realMove = phone.files.moveIn;
    jest.spyOn(phone.files, 'moveIn').mockImplementationOnce(async (src, rel) => {
      const dest = await realMove(src, rel);
      phone.disk.set(dest, phone.disk.get(dest)!.slice(0, 10)); // cut short
      return dest;
    });
    const out = await library.importFiles('book', [phone.stage('b.pdf', pdfBytes())]);
    expect(at(out.failed, 0).error.code).toBe('storage');
    expect(library.list()).toEqual([]);
    expect(phone.libraryFiles()).toEqual([]);
  });

  it('removes the stored file when the details cannot be saved', async () => {
    const { phone, library } = setup();
    await library.load();
    jest.spyOn(phone.store, 'setItem').mockRejectedValueOnce(new Error('storage full'));
    const out = await library.importFiles('book', [phone.stage('b.pdf', pdfBytes())]);
    expect(at(out.failed, 0).error.code).toBe('storage');
    expect(library.list()).toEqual([]);
    expect(phone.libraryFiles()).toEqual([]);
  });

  it('allows a retry after the saved library could not be read', async () => {
    const { phone, library } = setup();
    jest.spyOn(phone.store, 'getItem').mockRejectedValueOnce(new Error('read failed'));
    await expect(library.load()).rejects.toThrow('read failed');
    await expect(library.load()).resolves.toBeUndefined();
  });
});

describe('changing and removing items', () => {
  async function withOne(kind: 'quran' | 'audio' = 'quran') {
    const { phone, library } = setup();
    const file = kind === 'audio' ? phone.stage('x.mp3', mp3Bytes()) : phone.stage('x.pdf', pdfBytes());
    const { added } = await library.importFiles(kind, [file], { language: 'ps' });
    return { phone, library, item: at(added) };
  }

  it('renames and trims', async () => {
    const { library, item } = await withOne();
    const changed = await library.update(item.id, { title: '  My Quran  ' });
    expect(changed.title).toBe('My Quran');
    expect(library.get(item.id)?.title).toBe('My Quran');
    expect(changed.updatedAt).toBeGreaterThan(item.updatedAt);
  });

  it('rejects empty and over-long titles without changing anything', async () => {
    const { library, item } = await withOne();
    await expect(library.update(item.id, { title: '   ' })).rejects.toMatchObject({ code: 'invalid-title' });
    await expect(library.update(item.id, { title: 'x'.repeat(201) })).rejects.toMatchObject({ code: 'invalid-title' });
    expect(library.get(item.id)?.title).toBe('x');
  });

  it('reports a missing item', async () => {
    const { library } = await withOne();
    await expect(library.update('nope', { title: 'a' })).rejects.toBeInstanceOf(LibraryError);
  });

  it('sets and clears the reciter on audio, and the language on PDFs only', async () => {
    const audio = await withOne('audio');
    const set = await audio.library.update(audio.item.id, { reciter: ' Sheikh Test ', language: 'en' });
    expect(set.reciter).toBe('Sheikh Test');
    expect(set.language).toBeUndefined(); // audio has no text language
    const cleared = await audio.library.update(audio.item.id, { reciter: '  ' });
    expect(cleared.reciter).toBeUndefined();

    const pdf = await withOne();
    const lang = await pdf.library.update(pdf.item.id, { language: 'ur' });
    expect(lang.language).toBe('ur');
  });

  it('saves reading and listening progress', async () => {
    const pdf = await withOne();
    expect(await pdf.library.setProgress(pdf.item.id, { lastPage: 12.9, pageCount: 604 })).toBe(true);
    expect(pdf.library.get(pdf.item.id)).toMatchObject({ lastPage: 12, pageCount: 604 });

    const audio = await withOne('audio');
    await audio.library.setProgress(audio.item.id, { positionSec: 95.7, durationSec: 3600 });
    expect(audio.library.get(audio.item.id)).toMatchObject({ positionSec: 95, durationSec: 3600 });
  });

  it('ignores impossible progress values and fields from the wrong kind', async () => {
    const pdf = await withOne();
    await pdf.library.setProgress(pdf.item.id, { lastPage: 0, pageCount: Number.NaN, positionSec: 50 });
    const after = pdf.library.get(pdf.item.id)!;
    expect(after.lastPage).toBeUndefined();
    expect(after.pageCount).toBeUndefined();
    expect(after.positionSec).toBeUndefined();
  });

  it('does not write when progress has not changed', async () => {
    const { phone, library, item } = await withOne();
    await library.setProgress(item.id, { lastPage: 5 });
    const write = jest.spyOn(phone.store, 'setItem');
    await library.setProgress(item.id, { lastPage: 5 });
    expect(write).not.toHaveBeenCalled();
  });

  it('answers false for progress on an item that was deleted', async () => {
    const { library, item } = await withOne();
    await library.remove(item.id);
    expect(await library.setProgress(item.id, { lastPage: 3 })).toBe(false);
  });

  it('deletes the file and the entry, and survives a second delete', async () => {
    const { phone, library, item } = await withOne();
    await library.remove(item.id);
    expect(library.list()).toEqual([]);
    expect(phone.libraryFiles()).toEqual([]);
    await expect(library.remove(item.id)).resolves.toBeUndefined();

    const reopened = createLibrary(phone);
    await reopened.load();
    expect(reopened.list()).toEqual([]);
  });

  it('keeps the entry if the file could not be deleted', async () => {
    const { phone, library, item } = await withOne();
    jest.spyOn(phone.files, 'remove').mockRejectedValueOnce(new Error('busy'));
    await expect(library.remove(item.id)).rejects.toThrow('busy');
    expect(library.list()).toHaveLength(1);
    // What was saved to the phone must still list it, so the user can try deleting again after a restart.
    const reopened = createLibrary(phone);
    await reopened.load();
    expect(reopened.list()).toHaveLength(1);
    expect(phone.libraryFiles()).toHaveLength(1);
  });
});

describe('ordering and neighbours', () => {
  it('lists newest first and links previous and next within a kind', async () => {
    const { phone, library } = setup();
    for (const n of [1, 2, 3]) await library.importFiles('audio', [phone.stage(`t${n}.mp3`, mp3Bytes(n))]);
    await library.importFiles('quran', [phone.stage('q.pdf', pdfBytes())]);

    const audio = library.list('audio');
    expect(audio.map((i) => i.title)).toEqual(['t3', 't2', 't1']);
    expect(library.list('quran')).toHaveLength(1);
    expect(library.list()).toHaveLength(4);

    const middle = library.neighbors(at(audio, 1).id);
    expect(middle.prev?.title).toBe('t3');
    expect(middle.next?.title).toBe('t1');
    expect(library.neighbors(at(audio, 0).id).prev).toBeUndefined();
    expect(library.neighbors(at(audio, 2).id).next).toBeUndefined();
    expect(library.neighbors('missing')).toEqual({});
  });
});

describe('safety of the saved index', () => {
  it('keeps a copy of an unreadable index instead of silently discarding it', async () => {
    const { phone, library } = setup();
    phone.kv.set(INDEX_KEY, '{ this is not json');
    await library.load();
    expect(library.list()).toEqual([]);
    expect(phone.kv.get(CORRUPT_KEY)).toBe('{ this is not json');

    await library.importFiles('book', [phone.stage('b.pdf', pdfBytes())]);
    expect(phone.kv.get(CORRUPT_KEY)).toBe('{ this is not json');
    expect(library.list()).toHaveLength(1);
  });

  it('skips damaged entries but keeps good ones', async () => {
    const { phone, library } = setup();
    await library.importFiles('book', [phone.stage('b.pdf', pdfBytes())]);
    const saved = JSON.parse(phone.kv.get(INDEX_KEY)!);
    saved.items.push({ id: 5 }, null, 'text');
    phone.kv.set(INDEX_KEY, JSON.stringify(saved));

    const reopened = createLibrary(phone);
    await reopened.load();
    expect(reopened.list()).toHaveLength(1);
  });

  it('does not lose changes made at the same moment', async () => {
    const { phone, library } = setup();
    const out = await library.importFiles('audio', [1, 2, 3].map((n) => phone.stage(`t${n}.mp3`, mp3Bytes(n))));
    const [a, b, c] = out.added as [LibraryItem, LibraryItem, LibraryItem];
    await Promise.all([
      library.setProgress(a.id, { positionSec: 10 }),
      library.update(b.id, { title: 'Renamed' }),
      library.setProgress(c.id, { positionSec: 30, durationSec: 100 }),
      library.setProgress(a.id, { positionSec: 20 }),
      library.remove(b.id),
    ]);
    const reopened = createLibrary(phone);
    await reopened.load();
    const byId = Object.fromEntries(reopened.list().map((i) => [i.id, i]));
    expect(Object.keys(byId).sort()).toEqual([a.id, c.id].sort());
    expect(byId[a.id]?.positionSec).toBe(20);
    expect(byId[c.id]).toMatchObject({ positionSec: 30, durationSec: 100 });
  });

  it('tells listeners about every change', async () => {
    const { phone, library } = setup();
    const heard = jest.fn();
    const stop = library.subscribe(heard);
    await library.importFiles('book', [phone.stage('b.pdf', pdfBytes())]);
    const afterImport = heard.mock.calls.length;
    expect(afterImport).toBeGreaterThan(0);
    stop();
    await library.update(at(library.list()).id, { title: 'New' });
    expect(heard.mock.calls.length).toBe(afterImport);
  });
});
