/**
 * The personal library: PDFs and MP3s that the user adds on their own phone.
 *
 * Files are kept exactly as the user added them (never converted or edited).
 * Only small details such as title and last position are stored next to them.
 */
export type LibraryKind = 'quran' | 'book' | 'audio';
export type ContentLanguage = 'ar' | 'ps' | 'ur' | 'en' | 'other';

export interface LibraryItem {
  id: string;
  kind: LibraryKind;
  title: string;
  /** File name as it was on the phone when the user picked it. */
  originalName: string;
  /** Location inside the library folder, for example "quran/<id>.pdf". */
  path: string;
  sizeBytes: number;
  /** SHA-256 of the file, used to spot the same file added twice. */
  sha256: string;
  mimeType: 'application/pdf' | 'audio/mpeg';
  /** Language of the text (Quran PDFs and books). */
  language?: ContentLanguage;
  /** Reciter or speaker (audio). */
  reciter?: string;
  addedAt: number;
  updatedAt: number;
  /** PDF: last page read (first page is 1) and total pages. */
  lastPage?: number;
  pageCount?: number;
  /** Audio: last position and total length, in seconds. */
  positionSec?: number;
  durationSec?: number;
}

export interface KeyValueStore {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

export interface PickedFile {
  uri: string;
  name: string;
  size?: number;
  mimeType?: string;
}

/** Everything the library needs from the phone. Tests supply an in-memory version. */
export interface FileOps {
  readHead(uri: string, length: number): Promise<Uint8Array>;
  size(uri: string): Promise<number>;
  sha256(uri: string): Promise<string>;
  /** Moves a picked file into the library folder. Returns the new file address. */
  moveIn(sourceUri: string, relPath: string): Promise<string>;
  /** Address of a file already in the library. */
  uriFor(relPath: string): string;
  remove(relPath: string): Promise<void>;
  /** Deletes a leftover temporary copy. Never throws. */
  discard(uri: string): Promise<void>;
}

export interface Picker {
  /** Opens the phone's file chooser. Returns an empty list if the user cancels. */
  pick(kind: LibraryKind): Promise<PickedFile[]>;
}

export interface LibraryServices {
  store: KeyValueStore;
  files: FileOps;
  picker: Picker;
  now(): number;
  newId(): string;
}

export type LibraryErrorCode =
  | 'unsupported'
  | 'empty'
  | 'too-large'
  | 'duplicate'
  | 'invalid-title'
  | 'not-found'
  | 'storage';

export class LibraryError extends Error {
  constructor(
    public readonly code: LibraryErrorCode,
    message: string,
    /** For "duplicate": the title of the file already in the library. */
    public readonly existingTitle?: string,
  ) {
    super(message);
    this.name = 'LibraryError';
  }
}

export interface ImportOutcome {
  added: LibraryItem[];
  failed: { name: string; error: LibraryError }[];
}
