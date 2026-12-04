import { splitBismillah, showsBismillahHeading } from '@/lib/quran/bismillah';
import { ARABIC_EDITION_ID, chapters, getEdition, meta } from '@/lib/quran/data';
import { JUZ_COUNT, PAGE_COUNT, hasSajda, hizbOf, juzOf, juzStart, pageOf, pageStart } from '@/lib/quran/locate';

const arabic = () => getEdition(ARABIC_EDITION_ID).verses;

describe('Bismillah handling', () => {
  it('cuts the Bismillah off the first ayah of surahs 2 to 114, except 9, and keeps the rest of the ayah', () => {
    for (const c of chapters) {
      const first = arabic()[c.id - 1]![0]!;
      const split = splitBismillah(c.id, first, meta.bismillah);
      if (c.id === 1 || c.id === 9) {
        expect(split).toEqual({ hasHeading: false, text: first });
        expect(showsBismillahHeading(c.id)).toBe(false);
      } else {
        expect(showsBismillahHeading(c.id)).toBe(true);
        expect({ id: c.id, cut: split.hasHeading }).toEqual({ id: c.id, cut: true });
        // What is left is the real ayah: not empty, and exactly the words after the first four, unchanged.
        expect(split.text.trim()).not.toBe('');
        expect(split.text).toBe(first.split(' ').slice(4).join(' '));
      }
    }
  });

  it('handles surahs 95 and 97, whose source text has an extra shadda mark on the first letter', () => {
    for (const id of [95, 97]) {
      const first = arabic()[id - 1]![0]!;
      expect(first.startsWith(meta.bismillah.slice(0, 3))).toBe(false); // the variant spelling really is different
      const split = splitBismillah(id, first, meta.bismillah);
      expect(split.hasHeading).toBe(true);
      expect(split.text).toBe(first.split(' ').slice(4).join(' '));
    }
  });

  it('never cuts when the first words are not the Bismillah, so no text can be lost', () => {
    expect(splitBismillah(5, 'one two three four five', meta.bismillah)).toEqual({ hasHeading: false, text: 'one two three four five' });
    expect(splitBismillah(5, meta.bismillah, meta.bismillah)).toEqual({ hasHeading: false, text: meta.bismillah });
  });

  it('does not change the stored text', () => {
    const before = JSON.stringify(arabic()[1]);
    splitBismillah(2, arabic()[1]![0]!, meta.bismillah);
    expect(JSON.stringify(arabic()[1])).toBe(before);
  });
});

describe('juz, page and sajdah lookup', () => {
  it('finds the juz and page of well-known ayahs', () => {
    expect([juzOf(1, 1), pageOf(1, 1)]).toEqual([1, 1]);
    expect([juzOf(1, 7), pageOf(1, 7)]).toEqual([1, 1]);
    expect(pageOf(2, 1)).toBe(2);
    expect(juzOf(2, 141)).toBe(1);
    expect(juzOf(2, 142)).toBe(2);
    expect([juzOf(2, 255), pageOf(2, 255)]).toEqual([3, 42]); // Ayat al-Kursi
    expect([juzOf(114, 6), pageOf(114, 6)]).toEqual([30, 604]);
    expect(hizbOf(1, 1)).toBe(1);
    expect(hizbOf(114, 6)).toBe(240);
  });

  it('every juz and page start maps back to its own number, and numbers never go backwards', () => {
    expect(JUZ_COUNT).toBe(30);
    expect(PAGE_COUNT).toBe(604);
    for (let j = 1; j <= 30; j++) {
      const s = juzStart(j)!;
      expect(juzOf(s.surah, s.ayah)).toBe(j);
    }
    for (let p = 1; p <= 604; p++) {
      const s = pageStart(p)!;
      expect(pageOf(s.surah, s.ayah)).toBe(p);
    }
    let lastJuz = 1;
    let lastPage = 1;
    for (const c of chapters) {
      for (let a = 1; a <= c.verses; a++) {
        const j = juzOf(c.id, a);
        const p = pageOf(c.id, a);
        expect(j).toBeGreaterThanOrEqual(lastJuz);
        expect(p).toBeGreaterThanOrEqual(lastPage);
        lastJuz = j;
        lastPage = p;
      }
    }
    expect([lastJuz, lastPage]).toEqual([30, 604]);
    expect(juzStart(0)).toBeUndefined();
    expect(pageStart(605)).toBeUndefined();
  });

  it('marks the 15 sajdah ayahs', () => {
    expect(hasSajda(7, 206)).toBe(true);
    expect(hasSajda(1, 1)).toBe(false);
    let count = 0;
    for (const c of chapters) for (let a = 1; a <= c.verses; a++) if (hasSajda(c.id, a)) count++;
    expect(count).toBe(15);
  });
});
