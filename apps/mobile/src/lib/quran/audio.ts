import audioJson from '@/data/quran/audio-mp3quran.json';
import { SAUDI_RECITERS, type Reciter } from '@/data/reciters';
import { chapters } from './data';

interface AudioEntry {
  slug: string;
  entryId: string;
  sourceName: string;
  recitation: string;
  /** Folder address, ending in "/". The file for a surah is the number with 3 digits plus ".mp3". */
  server: string;
  surahCount: number;
}

interface AudioCatalogFile {
  provider: string;
  providerUrl: string;
  urlPattern: string;
  licenseNote: string;
  reciters: AudioEntry[];
}

const catalog = audioJson as unknown as AudioCatalogFile;

/** Where the recordings come from, shown in the app. */
export const AUDIO_PROVIDER = {
  name: catalog.provider,
  url: catalog.providerUrl,
  licenseNote: catalog.licenseNote,
};

export interface ReciterWithAudio extends Reciter {
  server: string;
  /** For example "Rewayat Hafs A'n Assem - Murattal". */
  recitation: string;
  /** The name the provider uses for this reciter. */
  sourceName: string;
}

const entryBySlug = new Map(catalog.reciters.map((e) => [e.slug, e]));

/** The Saudi reciters that have recordings, in display order. */
export const RECITERS: readonly ReciterWithAudio[] = SAUDI_RECITERS.flatMap((r) => {
  const e = entryBySlug.get(r.id);
  return e ? [{ ...r, server: e.server, recitation: e.recitation, sourceName: e.sourceName }] : [];
});

export function getReciter(slug: string | undefined): ReciterWithAudio | undefined {
  return RECITERS.find((r) => r.id === slug);
}

export function isValidSurah(n: number): boolean {
  return Number.isInteger(n) && n >= 1 && n <= chapters.length;
}

/** The streaming address of one full surah, for example https://server7.mp3quran.net/shur/001.mp3 */
export function surahAudioUrl(reciter: Pick<ReciterWithAudio, 'server'>, surah: number): string {
  if (!isValidSurah(surah)) throw new RangeError(`Surah must be 1 to ${chapters.length}, got ${surah}`);
  return `${reciter.server}${String(surah).padStart(3, '0')}.mp3`;
}
