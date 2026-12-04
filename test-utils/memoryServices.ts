import type { FileOps, KeyValueStore, LibraryKind, LibraryServices, Picker, PickedFile } from '@/lib/library/types';

/**
 * An in-memory phone for tests: a fake file system, a fake key-value store and
 * a fake file chooser. It never touches real storage.
 */
export class MemoryPhone implements LibraryServices {
  /** File address to its bytes. Holds both temporary copies and library files. */
  readonly disk = new Map<string, Uint8Array>();
  readonly kv = new Map<string, string>();
  /** What the next call to the file chooser returns. */
  nextPick: PickedFile[] = [];
  /** Make the next file move fail, to test error handling. */
  failNextMove = false;
  private clock = 1_700_000_000_000;
  private counter = 0;

  readonly store: KeyValueStore = {
    getItem: async (key) => this.kv.get(key) ?? null,
    setItem: async (key, value) => {
      this.kv.set(key, value);
    },
  };

  readonly files: FileOps = {
    readHead: async (uri, length) => this.bytes(uri).slice(0, length),
    size: async (uri) => this.bytes(uri).length,
    sha256: async (uri) => {
      const { createHash } = require('crypto') as typeof import('crypto');
      return createHash('sha256').update(this.bytes(uri)).digest('hex');
    },
    moveIn: async (sourceUri, relPath) => {
      if (this.failNextMove) {
        this.failNextMove = false;
        throw new Error('disk full');
      }
      const bytes = this.bytes(sourceUri);
      const dest = this.files.uriFor(relPath);
      this.disk.set(dest, bytes);
      this.disk.delete(sourceUri);
      return dest;
    },
    uriFor: (relPath) => `file:///library/${relPath}`,
    remove: async (relPath) => {
      this.disk.delete(this.files.uriFor(relPath));
    },
    discard: async (uri) => {
      this.disk.delete(uri);
    },
  };

  readonly picker: Picker = {
    pick: async (_kind: LibraryKind) => {
      const next = this.nextPick;
      this.nextPick = [];
      return next;
    },
  };

  now = () => (this.clock += 1000);
  newId = () => `id-${++this.counter}`;

  private bytes(uri: string): Uint8Array {
    const found = this.disk.get(uri);
    if (!found) throw new Error(`no such file: ${uri}`);
    return found;
  }

  /** Puts a fake picked file in the temporary area and returns what the chooser would hand over. */
  stage(name: string, bytes: Uint8Array, mimeType?: string): PickedFile {
    const uri = `file:///cache/${name}-${this.disk.size}`;
    this.disk.set(uri, bytes);
    return { uri, name, size: bytes.length, mimeType };
  }

  libraryFiles(): string[] {
    return [...this.disk.keys()].filter((k) => k.startsWith('file:///library/'));
  }
}

export const pdfBytes = (seed = 'a') => new TextEncoder().encode(`%PDF-1.7\n${seed.repeat(50)}\n%%EOF`);
export const mp3Bytes = (seed = 1) => {
  const out = new Uint8Array(600);
  out.set([0x49, 0x44, 0x33, 0x03, 0x00]); // "ID3" tag start
  out.fill(seed, 10);
  return out;
};

let phone = new MemoryPhone();
export const getPhone = () => phone;
export const resetPhone = () => {
  phone = new MemoryPhone();
  return phone;
};

/** Stand-in for src/lib/library/services (see jest.setup.ts). */
export const createDefaultServices = () => phone;
