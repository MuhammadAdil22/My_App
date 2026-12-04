import {
  LibraryError,
  type ContentLanguage,
  type ImportOutcome,
  type LibraryItem,
  type LibraryKind,
  type LibraryServices,
  type PickedFile,
} from './types';
import {
  HEAD_BYTES,
  MAX_TITLE_LENGTH,
  claimsMp3,
  claimsPdf,
  defaultTitle,
  looksLikeMp3,
  looksLikePdf,
  maxBytesFor,
} from './validation';

export const INDEX_KEY = 'qc.library.v1';
/** An unreadable index is copied here before a fresh one is started, so nothing is silently lost. */
export const CORRUPT_KEY = 'qc.library.v1.corrupt';

export interface ItemPatch {
  title?: string;
  /** Empty text clears the reciter. */
  reciter?: string;
  language?: ContentLanguage;
}

export interface ProgressPatch {
  lastPage?: number;
  pageCount?: number;
  positionSec?: number;
  durationSec?: number;
}

export interface Library {
  load(): Promise<void>;
  /** Newest first. */
  list(kind?: LibraryKind): LibraryItem[];
  get(id: string): LibraryItem | undefined;
  /** The item before and after this one in the list, within the same kind. */
  neighbors(id: string): { prev?: LibraryItem; next?: LibraryItem };
  fileUri(item: LibraryItem): string;
  importFiles(kind: LibraryKind, picked: PickedFile[], options?: { language?: ContentLanguage }): Promise<ImportOutcome>;
  update(id: string, patch: ItemPatch): Promise<LibraryItem>;
  /** Returns false if the item no longer exists (for example it was deleted while open). */
  setProgress(id: string, patch: ProgressPatch): Promise<boolean>;
  remove(id: string): Promise<void>;
  subscribe(listener: () => void): () => void;
}

function isItem(value: unknown): value is LibraryItem {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === 'string' &&
    (v.kind === 'quran' || v.kind === 'book' || v.kind === 'audio') &&
    typeof v.title === 'string' &&
    typeof v.path === 'string' &&
    typeof v.sizeBytes === 'number' &&
    typeof v.sha256 === 'string' &&
    typeof v.addedAt === 'number'
  );
}

export function createLibrary(services: LibraryServices): Library {
  const { store, files } = services;
  let items: LibraryItem[] = [];
  let loading: Promise<void> | null = null;
  let chain: Promise<unknown> = Promise.resolve();
  let snapshot: LibraryItem[] = [];
  const listeners = new Set<() => void>();

  const publish = () => {
    snapshot = [...items].sort((a, b) => b.addedAt - a.addedAt || items.indexOf(b) - items.indexOf(a));
    listeners.forEach((l) => l());
  };

  /** Runs changes to the saved index one at a time so two saves can never overwrite each other. */
  function enqueue<T>(job: () => Promise<T>): Promise<T> {
    const run = chain.then(job);
    chain = run.catch(() => undefined);
    return run;
  }

  async function persist(next: LibraryItem[]): Promise<void> {
    await store.setItem(INDEX_KEY, JSON.stringify({ version: 1, items: next }));
  }

  function load(): Promise<void> {
    if (!loading) {
      loading = (async () => {
        const raw = await store.getItem(INDEX_KEY);
        if (raw) {
          try {
            const parsed = JSON.parse(raw) as { items?: unknown };
            if (!Array.isArray(parsed.items)) throw new Error('no items list');
            items = parsed.items.filter(isItem);
          } catch {
            await store.setItem(CORRUPT_KEY, raw);
            items = [];
          }
        }
        publish();
      })().catch((error) => {
        loading = null; // allow a retry
        throw error;
      });
    }
    return loading;
  }

  const find = (id: string) => items.find((i) => i.id === id);
  const duplicateOf = (sha256: string) => items.find((i) => i.sha256 === sha256);

  async function importOne(kind: LibraryKind, file: PickedFile, language?: ContentLanguage): Promise<LibraryItem> {
    const audio = kind === 'audio';
    const typeClaimOk = audio ? claimsMp3(file.name, file.mimeType) : claimsPdf(file.name, file.mimeType);
    if (!typeClaimOk) throw new LibraryError('unsupported', `${file.name} is not a ${audio ? 'MP3' : 'PDF'} file`);

    const size = await files.size(file.uri);
    if (size <= 0) throw new LibraryError('empty', `${file.name} is empty`);
    if (size > maxBytesFor(kind)) throw new LibraryError('too-large', `${file.name} is too large`);

    const head = await files.readHead(file.uri, HEAD_BYTES);
    const contentOk = audio ? looksLikeMp3(head) : looksLikePdf(head);
    if (!contentOk) throw new LibraryError('unsupported', `${file.name} is not really a ${audio ? 'MP3' : 'PDF'}`);

    const sha256 = await files.sha256(file.uri);
    const existing = duplicateOf(sha256);
    if (existing) throw new LibraryError('duplicate', `${file.name} is already in the library`, existing.title);

    const id = services.newId();
    const path = `${kind}/${id}.${audio ? 'mp3' : 'pdf'}`;
    let newUri: string;
    try {
      newUri = await files.moveIn(file.uri, path);
      // Bytes are moved, never rewritten. A wrong size would mean the move failed.
      if ((await files.size(newUri)) !== size) throw new Error('size changed while moving');
    } catch (error) {
      await files.remove(path).catch(() => undefined);
      throw new LibraryError('storage', `could not store ${file.name}: ${String(error)}`);
    }

    const now = services.now();
    const item: LibraryItem = {
      id,
      kind,
      title: defaultTitle(file.name),
      originalName: file.name,
      path,
      sizeBytes: size,
      sha256,
      mimeType: audio ? 'audio/mpeg' : 'application/pdf',
      addedAt: now,
      updatedAt: now,
      ...(audio ? {} : { language: language ?? 'other' }),
    };

    try {
      await enqueue(async () => {
        // Checked again inside the queue in case another import added the same file meanwhile.
        const raced = duplicateOf(sha256);
        if (raced) throw new LibraryError('duplicate', `${file.name} is already in the library`, raced.title);
        const next = [...items, item];
        await persist(next);
        items = next;
        publish();
      });
    } catch (error) {
      await files.remove(path).catch(() => undefined);
      throw error instanceof LibraryError ? error : new LibraryError('storage', `could not save details: ${String(error)}`);
    }
    return item;
  }

  return {
    load,
    list: (kind) => (kind ? snapshot.filter((i) => i.kind === kind) : snapshot),
    get: (id) => find(id),
    neighbors(id) {
      const item = find(id);
      if (!item) return {};
      const row = snapshot.filter((i) => i.kind === item.kind);
      const at = row.findIndex((i) => i.id === id);
      return { prev: row[at - 1], next: row[at + 1] };
    },
    fileUri: (item) => files.uriFor(item.path),

    async importFiles(kind, picked, options) {
      await load();
      const outcome: ImportOutcome = { added: [], failed: [] };
      for (const file of picked) {
        try {
          outcome.added.push(await importOne(kind, file, options?.language));
        } catch (error) {
          await files.discard(file.uri);
          outcome.failed.push({
            name: file.name,
            error: error instanceof LibraryError ? error : new LibraryError('storage', String(error)),
          });
        }
      }
      return outcome;
    },

    async update(id, patch) {
      await load();
      return enqueue(async () => {
        const current = find(id);
        if (!current) throw new LibraryError('not-found', 'item not found');
        const changed: LibraryItem = { ...current, updatedAt: services.now() };
        if (patch.title !== undefined) {
          const title = patch.title.trim();
          if (title.length < 1 || title.length > MAX_TITLE_LENGTH) {
            throw new LibraryError('invalid-title', `title must be 1 to ${MAX_TITLE_LENGTH} characters`);
          }
          changed.title = title;
        }
        if (patch.reciter !== undefined) {
          const reciter = patch.reciter.trim().slice(0, MAX_TITLE_LENGTH);
          if (reciter) changed.reciter = reciter;
          else delete changed.reciter;
        }
        if (patch.language !== undefined && current.kind !== 'audio') changed.language = patch.language;
        const next = items.map((i) => (i.id === id ? changed : i));
        await persist(next);
        items = next;
        publish();
        return changed;
      });
    },

    async setProgress(id, patch) {
      await load();
      return enqueue(async () => {
        const current = find(id);
        if (!current) return false;
        const changed: LibraryItem = { ...current };
        const whole = (n: number | undefined) => (n !== undefined && Number.isFinite(n) && n >= 1 ? Math.floor(n) : undefined);
        const seconds = (n: number | undefined) => (n !== undefined && Number.isFinite(n) && n >= 0 ? Math.floor(n) : undefined);
        if (current.kind !== 'audio') {
          const lastPage = whole(patch.lastPage);
          const pageCount = whole(patch.pageCount);
          if (lastPage !== undefined) changed.lastPage = lastPage;
          if (pageCount !== undefined) changed.pageCount = pageCount;
        } else {
          const positionSec = seconds(patch.positionSec);
          const durationSec = seconds(patch.durationSec);
          if (positionSec !== undefined) changed.positionSec = positionSec;
          if (durationSec !== undefined) changed.durationSec = durationSec;
        }
        const same = JSON.stringify(changed) === JSON.stringify(current);
        if (same) return true;
        changed.updatedAt = services.now();
        const next = items.map((i) => (i.id === id ? changed : i));
        await persist(next);
        items = next;
        publish();
        return true;
      });
    },

    async remove(id) {
      await load();
      await enqueue(async () => {
        const current = find(id);
        if (!current) return;
        // File first: a leftover index entry can be deleted again, but a leftover file would be invisible.
        await files.remove(current.path);
        const next = items.filter((i) => i.id !== id);
        await persist(next);
        items = next;
        publish();
      });
    },

    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
