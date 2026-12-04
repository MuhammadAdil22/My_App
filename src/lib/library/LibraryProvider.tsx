import React, { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { createLibrary, type Library } from './library';
import { createDefaultServices } from './services';
import type { LibraryItem, LibraryKind, LibraryServices } from './types';

interface LibraryContextValue {
  library: Library;
  services: LibraryServices;
  /** False until the saved library has been read from the phone. */
  ready: boolean;
  /** Set if the saved library could not be read. */
  loadError: boolean;
}

const LibraryContext = createContext<LibraryContextValue | null>(null);

export function LibraryProvider({ children }: { children: React.ReactNode }) {
  const value = useMemo(() => {
    const services = createDefaultServices();
    return { services, library: createLibrary(services) };
  }, []);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let alive = true;
    value.library.load().then(
      () => alive && setReady(true),
      () => {
        if (alive) {
          setLoadError(true);
          setReady(true);
        }
      },
    );
    return () => {
      alive = false;
    };
  }, [value]);

  const context = useMemo(() => ({ ...value, ready, loadError }), [value, ready, loadError]);
  return <LibraryContext.Provider value={context}>{children}</LibraryContext.Provider>;
}

function useLibraryContext(): LibraryContextValue {
  const ctx = useContext(LibraryContext);
  if (!ctx) throw new Error('useLibrary must be used inside <LibraryProvider>');
  return ctx;
}

/** The library and its items. Re-renders whenever anything in the library changes. */
export function useLibrary() {
  const { library, services, ready, loadError } = useLibraryContext();
  // The list array only changes when the library changes, which keeps this stable between renders.
  const items = useSyncExternalStore(
    (onChange) => library.subscribe(onChange),
    () => library.list(),
  );
  return { library, services, ready, loadError, items };
}

export function useLibraryItems(kind: LibraryKind): LibraryItem[] {
  const { items } = useLibrary();
  return useMemo(() => items.filter((i) => i.kind === kind), [items, kind]);
}
