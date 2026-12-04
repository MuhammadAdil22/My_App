import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_TRANSLATION_ID, isTranslationId, isValidAyah } from './data';
import type { AyahRef } from './types';

const KEY = 'qc.quran.v1';

export const FONT_LIMITS = {
  arabic: { min: 22, max: 56, step: 2, initial: 32 },
  translation: { min: 14, max: 32, step: 2, initial: 18 },
} as const;

export const MAX_NOTE_LENGTH = 2000;

export interface Bookmark extends AyahRef {
  /** Milliseconds since 1970. */
  at: number;
}

export interface UserState {
  /** Edition id of the chosen translation, or null for Arabic only. */
  translationId: string | null;
  arabicSize: number;
  translationSize: number;
  lastRead: AyahRef | null;
  /** Newest first. */
  bookmarks: Bookmark[];
  /** Keyed "surah:ayah". */
  notes: Record<string, { text: string; at: number }>;
  lastListened: { reciter: string; surah: number; at: number } | null;
  /** Seconds, keyed "reciter:surah". Only unfinished recordings are kept. */
  listenPositions: Record<string, number>;
}

export const DEFAULT_USER_STATE: UserState = {
  translationId: DEFAULT_TRANSLATION_ID,
  arabicSize: FONT_LIMITS.arabic.initial,
  translationSize: FONT_LIMITS.translation.initial,
  lastRead: null,
  bookmarks: [],
  notes: {},
  lastListened: null,
  listenPositions: {},
};

export const ayahKey = (surah: number, ayah: number) => `${surah}:${ayah}`;
export const listenKey = (reciter: string, surah: number) => `${reciter}:${surah}`;

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isRec = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function parseRef(v: unknown): AyahRef | null {
  if (!isRec(v) || !isNum(v.surah) || !isNum(v.ayah)) return null;
  return isValidAyah(v.surah, v.ayah) ? { surah: v.surah, ayah: v.ayah } : null;
}

/** Reads saved JSON defensively. Anything invalid falls back to the default for that part. */
export function parseUserState(raw: string | null): UserState {
  if (!raw) return DEFAULT_USER_STATE;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return DEFAULT_USER_STATE;
  }
  if (!isRec(data)) return DEFAULT_USER_STATE;

  const translationId =
    data.translationId === null ? null : isTranslationId(data.translationId) ? data.translationId : DEFAULT_USER_STATE.translationId;

  const bookmarks: Bookmark[] = [];
  const seen = new Set<string>();
  if (Array.isArray(data.bookmarks)) {
    for (const b of data.bookmarks) {
      const ref = parseRef(b);
      if (!ref || !isRec(b)) continue;
      const key = ayahKey(ref.surah, ref.ayah);
      if (seen.has(key)) continue;
      seen.add(key);
      bookmarks.push({ ...ref, at: isNum(b.at) ? b.at : 0 });
    }
  }

  const notes: UserState['notes'] = {};
  if (isRec(data.notes)) {
    for (const [key, value] of Object.entries(data.notes)) {
      const m = /^(\d{1,3}):(\d{1,3})$/.exec(key);
      if (!m || !isRec(value) || typeof value.text !== 'string') continue;
      if (!isValidAyah(Number(m[1]), Number(m[2]))) continue;
      const text = value.text.slice(0, MAX_NOTE_LENGTH);
      if (text.trim() === '') continue;
      notes[key] = { text, at: isNum(value.at) ? value.at : 0 };
    }
  }

  let lastListened: UserState['lastListened'] = null;
  if (isRec(data.lastListened) && typeof data.lastListened.reciter === 'string' && isNum(data.lastListened.surah)) {
    const s = data.lastListened.surah;
    if (Number.isInteger(s) && s >= 1 && s <= 114) {
      lastListened = { reciter: data.lastListened.reciter, surah: s, at: isNum(data.lastListened.at) ? data.lastListened.at : 0 };
    }
  }

  const listenPositions: Record<string, number> = {};
  if (isRec(data.listenPositions)) {
    for (const [key, value] of Object.entries(data.listenPositions)) {
      if (isNum(value) && value > 0 && /^[a-z0-9-]+:\d{1,3}$/.test(key)) listenPositions[key] = value;
    }
  }

  return {
    translationId,
    arabicSize: isNum(data.arabicSize) ? clamp(data.arabicSize, FONT_LIMITS.arabic.min, FONT_LIMITS.arabic.max) : DEFAULT_USER_STATE.arabicSize,
    translationSize: isNum(data.translationSize)
      ? clamp(data.translationSize, FONT_LIMITS.translation.min, FONT_LIMITS.translation.max)
      : DEFAULT_USER_STATE.translationSize,
    lastRead: parseRef(data.lastRead),
    bookmarks,
    notes,
    lastListened,
    listenPositions,
  };
}

export type UserAction =
  | { type: 'setTranslation'; id: string | null }
  | { type: 'setArabicSize'; size: number }
  | { type: 'setTranslationSize'; size: number }
  | { type: 'setLastRead'; surah: number; ayah: number }
  | { type: 'toggleBookmark'; surah: number; ayah: number; at: number }
  | { type: 'setNote'; surah: number; ayah: number; text: string; at: number }
  | { type: 'setLastListened'; reciter: string; surah: number; at: number }
  | { type: 'setListenPosition'; reciter: string; surah: number; seconds: number };

/** Pure update. Returns the same object when nothing changes, so nothing is saved needlessly. */
export function reduceUserState(state: UserState, action: UserAction): UserState {
  switch (action.type) {
    case 'setTranslation': {
      if (action.id !== null && !isTranslationId(action.id)) return state;
      return action.id === state.translationId ? state : { ...state, translationId: action.id };
    }
    case 'setArabicSize': {
      const size = clamp(action.size, FONT_LIMITS.arabic.min, FONT_LIMITS.arabic.max);
      return size === state.arabicSize ? state : { ...state, arabicSize: size };
    }
    case 'setTranslationSize': {
      const size = clamp(action.size, FONT_LIMITS.translation.min, FONT_LIMITS.translation.max);
      return size === state.translationSize ? state : { ...state, translationSize: size };
    }
    case 'setLastRead': {
      if (!isValidAyah(action.surah, action.ayah)) return state;
      const cur = state.lastRead;
      if (cur && cur.surah === action.surah && cur.ayah === action.ayah) return state;
      return { ...state, lastRead: { surah: action.surah, ayah: action.ayah } };
    }
    case 'toggleBookmark': {
      if (!isValidAyah(action.surah, action.ayah)) return state;
      const exists = state.bookmarks.some((b) => b.surah === action.surah && b.ayah === action.ayah);
      return {
        ...state,
        bookmarks: exists
          ? state.bookmarks.filter((b) => !(b.surah === action.surah && b.ayah === action.ayah))
          : [{ surah: action.surah, ayah: action.ayah, at: action.at }, ...state.bookmarks],
      };
    }
    case 'setNote': {
      if (!isValidAyah(action.surah, action.ayah)) return state;
      const key = ayahKey(action.surah, action.ayah);
      const text = action.text.slice(0, MAX_NOTE_LENGTH);
      if (text.trim() === '') {
        if (!(key in state.notes)) return state;
        const { [key]: _removed, ...rest } = state.notes;
        return { ...state, notes: rest };
      }
      return { ...state, notes: { ...state.notes, [key]: { text, at: action.at } } };
    }
    case 'setLastListened': {
      if (!Number.isInteger(action.surah) || action.surah < 1 || action.surah > 114) return state;
      return { ...state, lastListened: { reciter: action.reciter, surah: action.surah, at: action.at } };
    }
    case 'setListenPosition': {
      const key = listenKey(action.reciter, action.surah);
      if (action.seconds > 0) {
        return state.listenPositions[key] === action.seconds
          ? state
          : { ...state, listenPositions: { ...state.listenPositions, [key]: action.seconds } };
      }
      if (!(key in state.listenPositions)) return state;
      const { [key]: _removed, ...rest } = state.listenPositions;
      return { ...state, listenPositions: rest };
    }
  }
}

export async function loadUserState(): Promise<UserState> {
  try {
    return parseUserState(await AsyncStorage.getItem(KEY));
  } catch {
    return DEFAULT_USER_STATE;
  }
}

export async function saveUserState(state: UserState): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // A convenience copy only. Cloud sync arrives with sign-in (Phase 7).
  }
}
