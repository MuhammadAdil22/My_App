import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_USER_STATE,
  ayahKey,
  loadUserState,
  reduceUserState,
  saveUserState,
  type UserAction,
  type UserState,
} from './userState';

interface QuranContextValue {
  /** False until the saved reading state has been read from the phone. */
  ready: boolean;
  state: UserState;
  /** Fast lookups for the reader. */
  bookmarkKeys: ReadonlySet<string>;
  dispatch: (action: UserAction) => void;
}

const QuranContext = createContext<QuranContextValue | null>(null);

/** Holds reading settings, bookmarks, notes, last read and listening progress, saved on this phone. */
export function QuranProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<UserState>(DEFAULT_USER_STATE);
  const [ready, setReady] = useState(false);
  const latest = useRef<UserState>(DEFAULT_USER_STATE);
  const loaded = useRef(false);

  useEffect(() => {
    let alive = true;
    void loadUserState().then((saved) => {
      if (!alive) return;
      latest.current = saved;
      loaded.current = true;
      setState(saved);
      setReady(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  const dispatch = useCallback((action: UserAction) => {
    // Until the saved state is read, changes are ignored so they cannot overwrite it.
    if (!loaded.current) return;
    const next = reduceUserState(latest.current, action);
    if (next === latest.current) return;
    latest.current = next;
    setState(next);
    void saveUserState(next);
  }, []);

  const value = useMemo<QuranContextValue>(
    () => ({
      ready,
      state,
      bookmarkKeys: new Set(state.bookmarks.map((b) => ayahKey(b.surah, b.ayah))),
      dispatch,
    }),
    [ready, state, dispatch],
  );

  return <QuranContext.Provider value={value}>{children}</QuranContext.Provider>;
}

export function useQuran(): QuranContextValue {
  const ctx = useContext(QuranContext);
  if (!ctx) throw new Error('useQuran must be used inside QuranProvider');
  return ctx;
}
