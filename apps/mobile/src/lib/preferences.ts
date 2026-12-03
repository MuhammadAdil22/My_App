import AsyncStorage from '@react-native-async-storage/async-storage';
import { isLocale, type Locale } from '@/i18n/strings';
import type { ThemeMode } from '@/theme/tokens';

const KEY = 'qc.preferences.v1';

export interface Preferences {
  themeMode: ThemeMode;
  /** null means "follow the device language". */
  locale: Locale | null;
}

export const DEFAULT_PREFERENCES: Preferences = { themeMode: 'system', locale: null };

function isThemeMode(v: unknown): v is ThemeMode {
  return v === 'system' || v === 'light' || v === 'dark';
}

/** Parses stored JSON defensively. Anything invalid falls back to defaults. */
export function parsePreferences(raw: string | null): Preferences {
  if (!raw) return DEFAULT_PREFERENCES;
  try {
    const data: unknown = JSON.parse(raw);
    if (typeof data !== 'object' || data === null) return DEFAULT_PREFERENCES;
    const rec = data as Record<string, unknown>;
    return {
      themeMode: isThemeMode(rec.themeMode) ? rec.themeMode : DEFAULT_PREFERENCES.themeMode,
      locale: isLocale(rec.locale) ? rec.locale : null,
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export async function loadPreferences(): Promise<Preferences> {
  try {
    return parsePreferences(await AsyncStorage.getItem(KEY));
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export async function savePreferences(prefs: Preferences): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    // Preferences are a convenience. Cloud sync arrives in Phase 7.
  }
}
