import { chapters, getChapter, isValidAyah } from './data';
import type { Chapter } from './types';

const ARABIC_INDIC = '٠١٢٣٤٥٦٧٨٩';
const PERSIAN = '۰۱۲۳۴۵۶۷۸۹';

/** Turns Arabic-Indic and Persian digits into 0-9, so "٢:٢٥٥" works. */
export function normalizeDigits(s: string): string {
  let out = '';
  for (const ch of s) {
    const a = ARABIC_INDIC.indexOf(ch);
    const p = PERSIAN.indexOf(ch);
    out += a >= 0 ? String(a) : p >= 0 ? String(p) : ch;
  }
  return out;
}

export type Reference =
  | { kind: 'empty' }
  | { kind: 'go'; surah: number; ayah: number | null }
  | { kind: 'invalid'; reason: 'surah' | 'ayah'; surah?: number }
  | { kind: 'text'; text: string };

/**
 * Reads what was typed in the search box.
 *   "2:255", "2 255", "2.255", "2-255"  -> surah 2, ayah 255
 *   "36"                                 -> surah 36
 *   anything else                        -> a name search
 */
export function parseReference(input: string): Reference {
  const q = normalizeDigits(input).trim();
  if (q === '') return { kind: 'empty' };
  const m = /^(\d{1,3})\s*[:.\-\s]\s*(\d{1,3})$/.exec(q) ?? /^(\d{1,3})$/.exec(q);
  if (!m) return { kind: 'text', text: q };
  const surah = Number(m[1]);
  const ayah = m[2] === undefined ? null : Number(m[2]);
  if (!getChapter(surah)) return { kind: 'invalid', reason: 'surah' };
  if (ayah !== null && !isValidAyah(surah, ayah)) return { kind: 'invalid', reason: 'ayah', surah };
  return { kind: 'go', surah, ayah };
}

/**
 * Makes spellings comparable: "Al-Baqara", "baqarah" and "Baqarah" all become "albaqara" / "baqara".
 * Letters only, no "h", "e" counts as "i" and "o" as "u", and repeated letters count once
 * ("Faatiha" = "fatiha" = "Fatihah", "Yaseen" = "Yasin").
 */
const simplify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '')
    .replace(/h/g, '')
    .replace(/e/g, 'i')
    .replace(/o/g, 'u')
    .replace(/(\p{L})\1+/gu, '$1');

/** Surahs whose English name, meaning or Arabic name contains the text. */
export function filterChapters(text: string): Chapter[] {
  const q = simplify(text);
  if (q === '') return [...chapters];
  return chapters.filter(
    (c) => simplify(c.transliteration).includes(q) || simplify(c.meaning).includes(q) || simplify(c.arabic).includes(q),
  );
}
