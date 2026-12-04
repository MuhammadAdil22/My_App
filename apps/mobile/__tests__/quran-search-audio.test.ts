import { SAUDI_RECITERS } from '@/data/reciters';
import { RECITERS, getReciter, surahAudioUrl } from '@/lib/quran/audio';
import { chapters } from '@/lib/quran/data';
import { filterChapters, normalizeDigits, parseReference } from '@/lib/quran/search';

describe('search box', () => {
  it('reads surah and ayah references', () => {
    expect(parseReference('2:255')).toEqual({ kind: 'go', surah: 2, ayah: 255 });
    expect(parseReference(' 2 255 ')).toEqual({ kind: 'go', surah: 2, ayah: 255 });
    expect(parseReference('36')).toEqual({ kind: 'go', surah: 36, ayah: null });
    expect(parseReference('114:6')).toEqual({ kind: 'go', surah: 114, ayah: 6 });
    expect(parseReference('')).toEqual({ kind: 'empty' });
    expect(parseReference('baqarah')).toEqual({ kind: 'text', text: 'baqarah' });
  });

  it('reads Arabic-Indic and Persian digits', () => {
    expect(normalizeDigits('٢:٢٥٥')).toBe('2:255');
    expect(parseReference('٢:٢٥٥')).toEqual({ kind: 'go', surah: 2, ayah: 255 });
    expect(parseReference('۳۶')).toEqual({ kind: 'go', surah: 36, ayah: null });
  });

  it('rejects surahs and ayahs that do not exist', () => {
    expect(parseReference('0')).toEqual({ kind: 'invalid', reason: 'surah' });
    expect(parseReference('115')).toEqual({ kind: 'invalid', reason: 'surah' });
    expect(parseReference('2:287')).toEqual({ kind: 'invalid', reason: 'ayah', surah: 2 });
    expect(parseReference('1:8')).toEqual({ kind: 'invalid', reason: 'ayah', surah: 1 });
    expect(parseReference('2:0')).toEqual({ kind: 'invalid', reason: 'ayah', surah: 2 });
  });

  it('filters surahs by English name, meaning and Arabic name', () => {
    expect(filterChapters('baqarah').map((c) => c.id)).toContain(2);
    expect(filterChapters('al-fatih').map((c) => c.id)).toContain(1);
    expect(filterChapters('FATIHA').map((c) => c.id)).toContain(1);
    expect(filterChapters(chapters[1]!.arabic).map((c) => c.id)).toContain(2);
    expect(filterChapters(chapters[35]!.meaning).map((c) => c.id)).toContain(36);
    expect(filterChapters('')).toHaveLength(114);
    // Common spellings of the same names.
    expect(filterChapters('fatihah').map((c) => c.id)).toContain(1);
    expect(filterChapters('yasin').map((c) => c.id)).toContain(36);
    expect(filterChapters('ikhlas').map((c) => c.id)).toContain(112);
    expect(filterChapters('imran').map((c) => c.id)).toContain(3);
    expect(filterChapters('rahman').map((c) => c.id)).toContain(55);
    expect(filterChapters('qxwv')).toHaveLength(0);
  });
});

describe('reciter audio catalogue', () => {
  it('has recordings for every Saudi reciter, in the same order, and no one else', () => {
    expect(RECITERS.map((r) => r.id)).toEqual(SAUDI_RECITERS.map((r) => r.id));
    expect(RECITERS).toHaveLength(14);
    expect(getReciter('abdul-rahman-al-sudais')?.nameEn).toBe('Abdul Rahman Al-Sudais');
    expect(getReciter('nobody')).toBeUndefined();
    expect(getReciter(undefined)).toBeUndefined();
  });

  it('builds the exact streaming address of a surah', () => {
    expect(surahAudioUrl(getReciter('saud-al-shuraim')!, 1)).toBe('https://server7.mp3quran.net/shur/001.mp3');
    expect(surahAudioUrl(getReciter('saud-al-shuraim')!, 114)).toBe('https://server7.mp3quran.net/shur/114.mp3');
    expect(surahAudioUrl(getReciter('abdul-rahman-al-sudais')!, 36)).toBe('https://server11.mp3quran.net/sds/036.mp3');
  });

  it('every address for every reciter and surah is a secure MP3Quran.net file, and none repeat', () => {
    const seen = new Set<string>();
    for (const r of RECITERS) {
      expect(r.recitation).toContain('Hafs');
      for (let n = 1; n <= 114; n++) {
        const url = surahAudioUrl(r, n);
        expect(url).toMatch(/^https:\/\/server\d+\.mp3quran\.net\/[\w-]+\/\d{3}\.mp3$/);
        expect(url.endsWith(`/${String(n).padStart(3, '0')}.mp3`)).toBe(true);
        seen.add(url);
      }
    }
    expect(seen.size).toBe(14 * 114);
  });

  it('refuses a surah that does not exist', () => {
    const r = getReciter('ali-jaber')!;
    expect(() => surahAudioUrl(r, 0)).toThrow(RangeError);
    expect(() => surahAudioUrl(r, 115)).toThrow(RangeError);
    expect(() => surahAudioUrl(r, 1.5)).toThrow(RangeError);
  });
});
