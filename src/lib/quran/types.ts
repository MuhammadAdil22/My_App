/** Shapes of the bundled Quran data (see scripts/build-quran-data.mjs). */

export interface Chapter {
  id: number;
  /** Arabic name, for example "البقرة". */
  arabic: string;
  /** For example "Al-Baqarah". */
  transliteration: string;
  /** For example "The Cow". */
  meaning: string;
  type: 'meccan' | 'medinan';
  verses: number;
}

/** Where a juz, hizb or page begins. */
export interface StartPoint {
  index: number;
  sura: number;
  aya: number;
}

export interface Sajda extends StartPoint {
  type: 'recommended' | 'obligatory';
}

export interface EditionMeta {
  id: string;
  kind: 'arabic' | 'translation';
  /** ar, ps, ur or en. */
  language: string;
  label: string;
  /** Required credit line, shown in the app. */
  credit: string;
  licenseUrl: string;
  version: string | null;
  sourceFile: string;
  sourceSha256: string;
  ayahCount: number;
  noteCount?: number;
  file: string;
  /** SHA-256 of the bundled file. */
  sha256: string;
  bytes: number;
}

export interface QuranMeta {
  source: string;
  sourceRevision: string;
  /** The exact text of ayah 1:1, from the data. */
  bismillah: string;
  chapters: Chapter[];
  juzs: StartPoint[];
  hizbs: StartPoint[];
  pages: StartPoint[];
  sajdas: Sajda[];
  editions: EditionMeta[];
  audio: { file: string; sha256: string; bytes: number };
}

/** One edition: `verses[surah - 1][ayah - 1]`, and footnotes keyed "surah:ayah". */
export interface EditionData {
  id: string;
  verses: string[][];
  notes?: Record<string, string>;
}

export interface AyahRef {
  surah: number;
  ayah: number;
}
