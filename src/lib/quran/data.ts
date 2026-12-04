import metaJson from '@/data/quran/meta.json';
import type { Chapter, EditionData, EditionMeta, QuranMeta } from './types';

export const meta = metaJson as unknown as QuranMeta;

export const ARABIC_EDITION_ID = 'ar-uthmani';
/** Pashto is the first choice for this app's readers. */
export const DEFAULT_TRANSLATION_ID = 'ps-rwwad';

/**
 * Each edition is a separate file that is only read when it is first needed,
 * so opening the app does not parse all 14 MB of text.
 * The list must match meta.json (a test checks it).
 */
const loaders: Record<string, () => unknown> = {
  'ar-uthmani': () => require('@/data/quran/ar-uthmani.json'),
  'ps-rwwad': () => require('@/data/quran/ps-rwwad.json'),
  'ps-sarfaraz': () => require('@/data/quran/ps-sarfaraz.json'),
  'ps-zakaria': () => require('@/data/quran/ps-zakaria.json'),
  'ur-junagarhi': () => require('@/data/quran/ur-junagarhi.json'),
  'ur-kanzuliman': () => require('@/data/quran/ur-kanzuliman.json'),
  'ur-mahmudulhasan': () => require('@/data/quran/ur-mahmudulhasan.json'),
  'en-saheeh': () => require('@/data/quran/en-saheeh.json'),
};

export const editionIds: readonly string[] = Object.keys(loaders);

const cache = new Map<string, EditionData>();

export function getEditionMeta(id: string): EditionMeta | undefined {
  return meta.editions.find((e) => e.id === id);
}

export function isTranslationId(id: unknown): id is string {
  return typeof id === 'string' && getEditionMeta(id)?.kind === 'translation';
}

export const translationEditions: readonly EditionMeta[] = meta.editions.filter((e) => e.kind === 'translation');

export function getEdition(id: string): EditionData {
  const cached = cache.get(id);
  if (cached) return cached;
  const load = loaders[id];
  if (!load) throw new Error(`Unknown Quran edition: ${id}`);
  const data = load() as EditionData;
  cache.set(id, data);
  return data;
}

export const chapters: readonly Chapter[] = meta.chapters;

export function getChapter(surah: number): Chapter | undefined {
  return Number.isInteger(surah) ? chapters[surah - 1] : undefined;
}

export function isValidAyah(surah: number, ayah: number): boolean {
  const c = getChapter(surah);
  return !!c && Number.isInteger(ayah) && ayah >= 1 && ayah <= c.verses;
}

/** Text of one ayah in an edition, or undefined when the position does not exist. */
export function ayahText(editionId: string, surah: number, ayah: number): string | undefined {
  if (!isValidAyah(surah, ayah)) return undefined;
  return getEdition(editionId).verses[surah - 1]?.[ayah - 1];
}
