import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_PREFERENCES, loadPreferences, parsePreferences, savePreferences } from '@/lib/preferences';

describe('preferences', () => {
  beforeEach(() => AsyncStorage.clear());

  it('returns defaults for missing or corrupt data', () => {
    expect(parsePreferences(null)).toEqual(DEFAULT_PREFERENCES);
    expect(parsePreferences('not json')).toEqual(DEFAULT_PREFERENCES);
    expect(parsePreferences('42')).toEqual(DEFAULT_PREFERENCES);
  });

  it('rejects unknown values field by field', () => {
    expect(parsePreferences(JSON.stringify({ themeMode: 'neon', locale: 'xx' }))).toEqual(DEFAULT_PREFERENCES);
    expect(parsePreferences(JSON.stringify({ themeMode: 'dark', locale: 'xx' }))).toEqual({
      themeMode: 'dark',
      locale: null,
    });
  });

  it('round-trips through storage', async () => {
    await savePreferences({ themeMode: 'dark', locale: 'ps' });
    expect(await loadPreferences()).toEqual({ themeMode: 'dark', locale: 'ps' });
  });
});
