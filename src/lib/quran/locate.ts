import { meta } from './data';
import type { StartPoint } from './types';

/** Index (1-based) of the last start point at or before surah:ayah. */
function indexAt(list: readonly StartPoint[], surah: number, ayah: number): number {
  let lo = 0;
  let hi = list.length - 1;
  let found = 0;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const p = list[mid]!;
    if (p.sura < surah || (p.sura === surah && p.aya <= ayah)) {
      found = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return list[found]!.index;
}

export const JUZ_COUNT = meta.juzs.length;
export const PAGE_COUNT = meta.pages.length;

export const juzOf = (surah: number, ayah: number) => indexAt(meta.juzs, surah, ayah);
export const pageOf = (surah: number, ayah: number) => indexAt(meta.pages, surah, ayah);
export const hizbOf = (surah: number, ayah: number) => indexAt(meta.hizbs, surah, ayah);

export function juzStart(juz: number): { surah: number; ayah: number } | undefined {
  const p = meta.juzs[juz - 1];
  return p ? { surah: p.sura, ayah: p.aya } : undefined;
}

export function pageStart(page: number): { surah: number; ayah: number } | undefined {
  const p = meta.pages[page - 1];
  return p ? { surah: p.sura, ayah: p.aya } : undefined;
}

const sajdaKeys = new Set(meta.sajdas.map((s) => `${s.sura}:${s.aya}`));
export const hasSajda = (surah: number, ayah: number) => sajdaKeys.has(`${surah}:${ayah}`);
