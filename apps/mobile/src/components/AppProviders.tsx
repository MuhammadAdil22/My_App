import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useFonts } from 'expo-font';
import { getLocales } from 'expo-localization';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { I18nProvider } from '@/i18n/I18nProvider';
import { detectLocale, type Locale } from '@/i18n/strings';
import { LibraryProvider } from '@/lib/library/LibraryProvider';
import { QuranProvider } from '@/lib/quran/QuranProvider';
import { DEFAULT_PREFERENCES, loadPreferences, savePreferences, type Preferences } from '@/lib/preferences';
import { fontSources } from '@/theme/fonts';
import { ThemeProvider } from '@/theme/ThemeProvider';
import type { ThemeMode } from '@/theme/tokens';

SplashScreen.preventAutoHideAsync().catch(() => {});

/** Loads saved preferences once, then renders the app with them applied. */
export function AppProviders({ children }: { children: React.ReactNode }) {
  const [prefs, setPrefs] = useState<Preferences | null>(null);
  // The Quran fonts are bundled in the app. If they ever fail to load, the app still opens with the phone's own font.
  const [fontsLoaded, fontError] = useFonts(fontSources);
  const fontsDone = fontsLoaded || fontError !== null;
  const latest = useRef<Preferences>(DEFAULT_PREFERENCES);

  useEffect(() => {
    let alive = true;
    loadPreferences().then((loaded) => {
      if (!alive) return;
      latest.current = loaded;
      setPrefs(loaded);
    });
    return () => {
      alive = false;
    };
  }, []);

  const ready = prefs !== null && fontsDone;
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  const onModeChange = useCallback((themeMode: ThemeMode) => {
    latest.current = { ...latest.current, themeMode };
    void savePreferences(latest.current);
  }, []);

  const onLocaleChange = useCallback((locale: Locale) => {
    latest.current = { ...latest.current, locale };
    void savePreferences(latest.current);
  }, []);

  if (!prefs || !fontsDone) return null;

  const initialLocale = prefs.locale ?? detectLocale(getLocales()[0]?.languageTag);

  return (
    <SafeAreaProvider>
      <ThemeProvider initialMode={prefs.themeMode} onModeChange={onModeChange}>
        <I18nProvider initialLocale={initialLocale} onLocaleChange={onLocaleChange}>
          <LibraryProvider>
            <QuranProvider>{children}</QuranProvider>
          </LibraryProvider>
        </I18nProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
