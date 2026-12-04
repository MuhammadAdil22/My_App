/**
 * In the Tanzil text, the first ayah of most surahs starts with the Bismillah
 * ("بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ" followed by the real ayah). Mushaf pages show the
 * Bismillah as a separate heading, so the reader splits it off for display.
 *
 * The stored text is never changed: this only decides where to cut a copy.
 *
 *  - Surah 1: the Bismillah IS ayah 1. It is shown as an ayah and not cut.
 *  - Surah 9: has no Bismillah.
 *  - Surahs 95 and 97 carry an extra shadda mark on the first letter in the
 *    source file. The cut is found by comparing the first four words with the
 *    shadda ignored, so these two surahs are handled the same way as the rest.
 *    If the words ever do not match, nothing is cut and the full text is shown.
 */
const SHADDA = 'ّ';
const strip = (s: string) => s.split(SHADDA).join('');

export interface BismillahSplit {
  /** True when the ayah starts with a Bismillah that is shown as a heading. */
  hasHeading: boolean;
  /** The ayah text to show as the ayah (everything after the Bismillah). */
  text: string;
}

export function splitBismillah(surah: number, ayahOne: string, bismillah: string): BismillahSplit {
  if (surah === 1 || surah === 9) return { hasHeading: false, text: ayahOne };
  const count = bismillah.split(' ').length;
  const words = ayahOne.split(' ');
  if (words.length <= count) return { hasHeading: false, text: ayahOne };
  const head = words.slice(0, count).join(' ');
  if (strip(head) !== strip(bismillah)) return { hasHeading: false, text: ayahOne };
  return { hasHeading: true, text: words.slice(count).join(' ') };
}

/** Whether the reader shows a Bismillah heading above this surah. */
export function showsBismillahHeading(surah: number): boolean {
  return surah !== 1 && surah !== 9;
}
