import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';
import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, FileMode, Paths } from 'expo-file-system';
import type { FileOps, LibraryServices, Picker } from './types';

/**
 * The real phone: app storage, the system file chooser and the file system.
 * Tests replace this whole module with an in-memory version (jest.setup.ts).
 *
 * Safety rule used throughout: the user's original files are never changed or
 * deleted. The file chooser first makes a temporary copy inside the app's own
 * cache folder, and only that copy is ever moved or deleted.
 */

const libraryRoot = () => new Directory(Paths.document, 'library');

function cacheRoot(): string {
  const uri = Paths.cache.uri;
  return uri.endsWith('/') ? uri : `${uri}/`;
}

const isInAppCache = (uri: string) => uri.startsWith(cacheRoot());

const files: FileOps = {
  async readHead(uri, length) {
    const handle = new File(uri).open(FileMode.ReadOnly);
    try {
      return await handle.readBytes(length);
    } finally {
      handle.close();
    }
  },

  async size(uri) {
    return new File(uri).size;
  },

  // Computed natively in 64 KB pieces, so large files do not fill memory.
  async sha256(uri) {
    return new File(uri).digest('SHA-256');
  },

  async moveIn(sourceUri, relPath) {
    const destination = new File(libraryRoot(), relPath);
    destination.parentDirectory.create({ intermediates: true, idempotent: true });
    const source = new File(sourceUri);
    if (isInAppCache(sourceUri)) {
      await source.move(destination);
    } else {
      // Not our temporary copy, so it is someone else's file: copy it and leave it where it is.
      await source.copy(destination);
    }
    return destination.uri;
  },

  uriFor: (relPath) => new File(libraryRoot(), relPath).uri,

  async remove(relPath) {
    const file = new File(libraryRoot(), relPath);
    if (file.exists) file.delete();
  },

  async discard(uri) {
    try {
      if (!isInAppCache(uri)) return; // never delete anything outside the app's own cache
      const file = new File(uri);
      if (file.exists) file.delete();
    } catch {
      // A leftover temporary file is harmless; the system clears the cache when space runs low.
    }
  },
};

const picker: Picker = {
  async pick(kind) {
    const result = await DocumentPicker.getDocumentAsync({
      // Some phones label MP3 files as generic binary files, so those stay visible too.
      type: kind === 'audio' ? ['audio/*', 'application/octet-stream'] : ['application/pdf'],
      copyToCacheDirectory: true,
      multiple: true,
    });
    if (result.canceled) return [];
    return result.assets.map((a) => ({ uri: a.uri, name: a.name, size: a.size, mimeType: a.mimeType }));
  },
};

export function createDefaultServices(): LibraryServices {
  return { store: AsyncStorage, files, picker, now: () => Date.now(), newId: () => randomUUID() };
}
