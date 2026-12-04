import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ARABIC_EDITION_ID, DEFAULT_TRANSLATION_ID, chapters, editionIds, getEdition, getEditionMeta, isValidAyah, meta, translationEditions } from '@/lib/quran/data';

const dataDir = join(__dirname, '../src/data/quran');
const sha = (file: string) => createHash('sha256').update(readFileSync(join(dataDir, file))).digest('hex');

describe('bundled Quran data', () => {
  it('has 114 surahs numbered 1 to 114 and 6,236 ayahs in total', () => {
    expect(chapters).toHaveLength(114);
    expect(chapters.map((c) => c.id)).toEqual(Array.from({ length: 114 }, (_, i) => i + 1));
    expect(chapters.reduce((sum, c) => sum + c.verses, 0)).toBe(6236);
    // Well-known counts, checked independently of the data file.
    expect(chapters[0]!.verses).toBe(7);
    expect(chapters[1]!.verses).toBe(286);
    expect(chapters[111]!.verses).toBe(4);
    expect(chapters.filter((c) => c.type === 'meccan').length + chapters.filter((c) => c.type === 'medinan').length).toBe(114);
  });

  it('every shipped file still matches the checksum recorded when it was built', () => {
    for (const e of meta.editions) {
      expect(sha(e.file)).toBe(e.sha256);
    }
    expect(sha(meta.audio.file)).toBe(meta.audio.sha256);
  });

  it('every edition has every ayah of every surah, with no empty text', () => {
    for (const id of editionIds) {
      const edition = getEdition(id);
      expect(edition.verses).toHaveLength(114);
      let total = 0;
      chapters.forEach((c, i) => {
        const verses = edition.verses[i]!;
        expect(verses).toHaveLength(c.verses);
        for (const text of verses) {
          expect(typeof text).toBe('string');
          expect(text.trim()).not.toBe('');
        }
        total += verses.length;
      });
      expect(total).toBe(6236);
    }
  });

  it('the editions in the code match the editions in the data', () => {
    expect([...editionIds].sort()).toEqual(meta.editions.map((e) => e.id).sort());
    expect(getEditionMeta(ARABIC_EDITION_ID)?.kind).toBe('arabic');
    expect(getEditionMeta(DEFAULT_TRANSLATION_ID)?.language).toBe('ps');
    const languages = new Set(translationEditions.map((e) => e.language));
    expect(languages).toEqual(new Set(['ps', 'ur', 'en']));
  });

  it('every edition names its source, credit, licence and (where published) version', () => {
    for (const e of meta.editions) {
      expect(e.label.length).toBeGreaterThan(5);
      expect(e.credit.length).toBeGreaterThan(20);
      expect(e.licenseUrl).toMatch(/^https:\/\//);
      expect(e.sourceSha256).toMatch(/^[0-9a-f]{64}$/);
      expect(e.sourceFile).toMatch(/^data\//);
    }
    // The publisher requires a version number for the QuranEnc editions.
    for (const id of ['ps-rwwad', 'ps-sarfaraz', 'ps-zakaria', 'ur-junagarhi', 'en-saheeh']) {
      expect(getEditionMeta(id)?.version).toMatch(/^\d+\.\d+\.\d+$/);
      expect(getEditionMeta(id)?.credit).toContain('QuranEnc.com');
    }
    expect(getEditionMeta(ARABIC_EDITION_ID)?.credit).toContain('Tanzil');
    expect(meta.sourceRevision).toMatch(/^[0-9a-f]{40}$/);
  });

  it('keeps the footnotes of the editions that have them', () => {
    expect(Object.keys(getEdition('ur-junagarhi').notes ?? {})).toHaveLength(getEditionMeta('ur-junagarhi')!.noteCount!);
    expect(Object.keys(getEdition('en-saheeh').notes ?? {})).toHaveLength(getEditionMeta('en-saheeh')!.noteCount!);
    expect(getEditionMeta('ur-junagarhi')!.noteCount).toBeGreaterThan(1000);
    for (const key of Object.keys(getEdition('en-saheeh').notes ?? {})) {
      const [s, a] = key.split(':').map(Number);
      expect(isValidAyah(s!, a!)).toBe(true);
    }
  });

  it('the Bismillah in the data is the text of ayah 1:1', () => {
    expect(meta.bismillah).toBe(getEdition(ARABIC_EDITION_ID).verses[0]![0]);
    expect(meta.bismillah.split(' ')).toHaveLength(4);
  });

  it('has 30 juz, 240 hizb, 604 pages and 15 sajdah positions that exist', () => {
    expect(meta.juzs).toHaveLength(30);
    expect(meta.hizbs).toHaveLength(240);
    expect(meta.pages).toHaveLength(604);
    expect(meta.sajdas).toHaveLength(15);
    for (const p of [...meta.juzs, ...meta.hizbs, ...meta.pages, ...meta.sajdas]) {
      expect(isValidAyah(p.sura, p.aya)).toBe(true);
    }
  });
});
