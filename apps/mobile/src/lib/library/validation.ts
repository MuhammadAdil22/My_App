import type { LibraryKind } from './types';

/** Same limits as the database and the storage buckets (supabase/migrations). */
export const MAX_PDF_BYTES = 524_288_000; // 500 MB
export const MAX_AUDIO_BYTES = 209_715_200; // 200 MB
export const MAX_TITLE_LENGTH = 200;

/** How many bytes from the start of a file are inspected to check its type. */
export const HEAD_BYTES = 4096;

export function maxBytesFor(kind: LibraryKind): number {
  return kind === 'audio' ? MAX_AUDIO_BYTES : MAX_PDF_BYTES;
}

export function extensionOf(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  return dot < 0 ? '' : fileName.slice(dot + 1).toLowerCase();
}

/** "Surah_Baqarah.mp3" becomes "Surah Baqarah". Never returns an empty title. */
export function defaultTitle(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  const base = dot > 0 ? fileName.slice(0, dot) : fileName;
  const cleaned = base.replace(/_+/g, ' ').replace(/\s+/g, ' ').trim();
  return cleaned.length > 0 ? cleaned.slice(0, MAX_TITLE_LENGTH) : 'Untitled';
}

/**
 * A PDF starts with "%PDF-". The PDF standard allows a little junk before it,
 * so the first 1024 bytes are searched.
 */
export function looksLikePdf(head: Uint8Array): boolean {
  const limit = Math.min(head.length, 1024) - 4;
  for (let i = 0; i <= limit; i++) {
    if (head[i] === 0x25 && head[i + 1] === 0x50 && head[i + 2] === 0x44 && head[i + 3] === 0x46 && head[i + 4] === 0x2d) {
      return true;
    }
  }
  return false;
}

/**
 * An MP3 starts with an "ID3" tag or directly with an audio frame. A frame
 * begins with eleven set bits, then a valid version and layer.
 */
export function looksLikeMp3(head: Uint8Array): boolean {
  if (head.length >= 3 && head[0] === 0x49 && head[1] === 0x44 && head[2] === 0x33) return true;
  for (let i = 0; i + 1 < head.length; i++) {
    if (head[i] !== 0xff) continue;
    const b = head[i + 1] ?? 0;
    const syncOk = (b & 0xe0) === 0xe0;
    const versionOk = ((b >> 3) & 0x03) !== 0x01; // 01 is reserved
    const layerOk = ((b >> 1) & 0x03) !== 0x00; // 00 is reserved
    if (syncOk && versionOk && layerOk) return true;
  }
  return false;
}

/** True if the name or reported type says the file should be a PDF. */
export function claimsPdf(name: string, mimeType?: string): boolean {
  return extensionOf(name) === 'pdf' || mimeType === 'application/pdf';
}

/** True if the name or reported type says the file should be an MP3. */
export function claimsMp3(name: string, mimeType?: string): boolean {
  return extensionOf(name) === 'mp3' || mimeType === 'audio/mpeg' || mimeType === 'audio/mp3';
}

/** 1536000 becomes "1.5 MB". */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

/** 3725 becomes "1:02:05"; 125 becomes "2:05". */
export function formatTime(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
}
