import { DEFAULT_LOCALE, LOCALES, detectLocale, isRtlLocale, strings, translate } from '@/i18n/strings';

describe('i18n', () => {
  it('every locale defines every key', () => {
    const keys = Object.keys(strings.en).sort();
    for (const { code } of LOCALES) {
      expect(Object.keys(strings[code]).sort()).toEqual(keys);
    }
  });

  it('marks Urdu, Pashto and Arabic as RTL and English as LTR', () => {
    expect(isRtlLocale('en')).toBe(false);
    expect(isRtlLocale('ur')).toBe(true);
    expect(isRtlLocale('ps')).toBe(true);
    expect(isRtlLocale('ar')).toBe(true);
  });

  it('detects supported device languages and falls back to English', () => {
    expect(detectLocale('ur-PK')).toBe('ur');
    expect(detectLocale('ps_AF')).toBe('ps');
    expect(detectLocale('AR-SA')).toBe('ar');
    expect(detectLocale('fr-FR')).toBe(DEFAULT_LOCALE);
    expect(detectLocale(undefined)).toBe(DEFAULT_LOCALE);
  });

  it('translates tab labels per locale', () => {
    expect(translate('en', 'tabs.cloud')).toBe('My Cloud');
    expect(translate('ur', 'tabs.read')).toBe('پڑھیں');
    expect(translate('ps', 'tabs.home')).toBe('کور');
    expect(translate('ar', 'tabs.listen')).toBe('استمع');
  });
});
