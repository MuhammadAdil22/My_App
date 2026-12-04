import { DEFAULT_USER_STATE, FONT_LIMITS, MAX_NOTE_LENGTH, parseUserState, reduceUserState, type UserState } from '@/lib/quran/userState';

const base = DEFAULT_USER_STATE;

describe('reading state', () => {
  it('starts with Pashto Rowwad, normal text sizes and nothing saved', () => {
    expect(base.translationId).toBe('ps-rwwad');
    expect(base.lastRead).toBeNull();
    expect(base.bookmarks).toEqual([]);
  });

  it('chooses a translation, or Arabic only, and ignores unknown choices', () => {
    expect(reduceUserState(base, { type: 'setTranslation', id: 'en-saheeh' }).translationId).toBe('en-saheeh');
    expect(reduceUserState(base, { type: 'setTranslation', id: null }).translationId).toBeNull();
    expect(reduceUserState(base, { type: 'setTranslation', id: 'ar-uthmani' })).toBe(base); // not a translation
    expect(reduceUserState(base, { type: 'setTranslation', id: 'made-up' })).toBe(base);
  });

  it('keeps text sizes inside the limits', () => {
    expect(reduceUserState(base, { type: 'setArabicSize', size: 999 }).arabicSize).toBe(FONT_LIMITS.arabic.max);
    expect(reduceUserState(base, { type: 'setArabicSize', size: 1 }).arabicSize).toBe(FONT_LIMITS.arabic.min);
    expect(reduceUserState(base, { type: 'setTranslationSize', size: 24 }).translationSize).toBe(24);
    expect(reduceUserState(base, { type: 'setTranslationSize', size: 0 }).translationSize).toBe(FONT_LIMITS.translation.min);
  });

  it('remembers where reading stopped, and ignores places that do not exist', () => {
    expect(reduceUserState(base, { type: 'setLastRead', surah: 2, ayah: 255 }).lastRead).toEqual({ surah: 2, ayah: 255 });
    expect(reduceUserState(base, { type: 'setLastRead', surah: 2, ayah: 287 })).toBe(base);
    expect(reduceUserState(base, { type: 'setLastRead', surah: 115, ayah: 1 })).toBe(base);
    const s = reduceUserState(base, { type: 'setLastRead', surah: 3, ayah: 1 });
    expect(reduceUserState(s, { type: 'setLastRead', surah: 3, ayah: 1 })).toBe(s); // unchanged: nothing to save
  });

  it('adds and removes bookmarks, newest first', () => {
    let s = reduceUserState(base, { type: 'toggleBookmark', surah: 2, ayah: 255, at: 1 });
    s = reduceUserState(s, { type: 'toggleBookmark', surah: 36, ayah: 1, at: 2 });
    expect(s.bookmarks.map((b) => `${b.surah}:${b.ayah}`)).toEqual(['36:1', '2:255']);
    s = reduceUserState(s, { type: 'toggleBookmark', surah: 36, ayah: 1, at: 3 });
    expect(s.bookmarks.map((b) => `${b.surah}:${b.ayah}`)).toEqual(['2:255']);
    expect(reduceUserState(s, { type: 'toggleBookmark', surah: 1, ayah: 9, at: 4 })).toBe(s);
  });

  it('saves, changes and removes notes; a blank note removes it; long notes are cut', () => {
    let s = reduceUserState(base, { type: 'setNote', surah: 1, ayah: 2, text: 'first', at: 1 });
    expect(s.notes['1:2']).toEqual({ text: 'first', at: 1 });
    s = reduceUserState(s, { type: 'setNote', surah: 1, ayah: 2, text: 'second', at: 2 });
    expect(s.notes['1:2']!.text).toBe('second');
    s = reduceUserState(s, { type: 'setNote', surah: 1, ayah: 2, text: '   ', at: 3 });
    expect(s.notes).toEqual({});
    expect(reduceUserState(s, { type: 'setNote', surah: 1, ayah: 2, text: '', at: 4 })).toBe(s);
    const long = reduceUserState(base, { type: 'setNote', surah: 1, ayah: 1, text: 'x'.repeat(MAX_NOTE_LENGTH + 50), at: 1 });
    expect(long.notes['1:1']!.text).toHaveLength(MAX_NOTE_LENGTH);
  });

  it('tracks listening: last recording and the place stopped, cleared when finished', () => {
    let s = reduceUserState(base, { type: 'setLastListened', reciter: 'ali-jaber', surah: 18, at: 5 });
    expect(s.lastListened).toEqual({ reciter: 'ali-jaber', surah: 18, at: 5 });
    s = reduceUserState(s, { type: 'setListenPosition', reciter: 'ali-jaber', surah: 18, seconds: 125 });
    expect(s.listenPositions).toEqual({ 'ali-jaber:18': 125 });
    s = reduceUserState(s, { type: 'setListenPosition', reciter: 'ali-jaber', surah: 18, seconds: 0 });
    expect(s.listenPositions).toEqual({});
    expect(reduceUserState(base, { type: 'setLastListened', reciter: 'x', surah: 0, at: 1 })).toBe(base);
  });
});

describe('reading saved state back', () => {
  it('round-trips a full state', () => {
    let s: UserState = base;
    s = reduceUserState(s, { type: 'setTranslation', id: 'ur-kanzuliman' });
    s = reduceUserState(s, { type: 'setArabicSize', size: 40 });
    s = reduceUserState(s, { type: 'setLastRead', surah: 18, ayah: 10 });
    s = reduceUserState(s, { type: 'toggleBookmark', surah: 2, ayah: 255, at: 7 });
    s = reduceUserState(s, { type: 'setNote', surah: 2, ayah: 255, text: 'note', at: 8 });
    s = reduceUserState(s, { type: 'setLastListened', reciter: 'saud-al-shuraim', surah: 1, at: 9 });
    s = reduceUserState(s, { type: 'setListenPosition', reciter: 'saud-al-shuraim', surah: 1, seconds: 30 });
    expect(parseUserState(JSON.stringify(s))).toEqual(s);
  });

  it('falls back safely on missing, broken or hostile saved data', () => {
    expect(parseUserState(null)).toEqual(base);
    expect(parseUserState('not json')).toEqual(base);
    expect(parseUserState('[1,2]')).toEqual(base);
    expect(parseUserState('42')).toEqual(base);
    const messy = parseUserState(
      JSON.stringify({
        translationId: 'made-up',
        arabicSize: 9999,
        translationSize: 'big',
        lastRead: { surah: 2, ayah: 999 },
        bookmarks: [{ surah: 2, ayah: 255, at: 1 }, { surah: 2, ayah: 255, at: 2 }, { surah: 200, ayah: 1 }, 'x', null],
        notes: { '1:1': { text: 'ok', at: 1 }, '1:99': { text: 'no', at: 1 }, bad: { text: 'no' }, '2:2': { text: '  ' } },
        lastListened: { reciter: 'a', surah: 500, at: 1 },
        listenPositions: { 'ali-jaber:18': 40, 'ali-jaber:18x': 5, 'x:1': -3, 'y:1': 'NaN' },
      }),
    );
    expect(messy.translationId).toBe(base.translationId);
    expect(messy.arabicSize).toBe(FONT_LIMITS.arabic.max);
    expect(messy.translationSize).toBe(base.translationSize);
    expect(messy.lastRead).toBeNull();
    expect(messy.bookmarks).toEqual([{ surah: 2, ayah: 255, at: 1 }]);
    expect(Object.keys(messy.notes)).toEqual(['1:1']);
    expect(messy.lastListened).toBeNull();
    expect(messy.listenPositions).toEqual({ 'ali-jaber:18': 40 });
  });

  it('keeps "Arabic only" as a real choice', () => {
    expect(parseUserState(JSON.stringify({ translationId: null })).translationId).toBeNull();
  });
});
