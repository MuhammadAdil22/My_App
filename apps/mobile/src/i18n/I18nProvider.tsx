import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { I18nManager } from 'react-native';
import { isRtlLocale, translate, type Locale, type StringKey } from './strings';

interface I18nContextValue {
  locale: Locale;
  isRtl: boolean;
  t: (key: StringKey) => string;
  setLocale: (locale: Locale) => void;
  /** True when the chosen language needs a different layout direction than the one currently applied. */
  needsRestart: boolean;
}

const I18nContext = createContext<I18nContextValue | null>(null);

interface Props {
  initialLocale: Locale;
  onLocaleChange?: (locale: Locale) => void;
  children: React.ReactNode;
}

/**
 * React Native applies layout direction at startup, so switching between an
 * LTR and an RTL language is saved immediately but only takes full effect
 * after the app restarts. The profile screen tells the user when that applies.
 */
export function I18nProvider({ initialLocale, onLocaleChange, children }: Props) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);

  const setLocale = useCallback(
    (next: Locale) => {
      setLocaleState(next);
      const rtl = isRtlLocale(next);
      I18nManager.allowRTL(true);
      I18nManager.forceRTL(rtl);
      onLocaleChange?.(next);
    },
    [onLocaleChange],
  );

  const value = useMemo<I18nContextValue>(() => {
    const rtl = isRtlLocale(locale);
    return {
      locale,
      isRtl: rtl,
      t: (key) => translate(locale, key),
      setLocale,
      needsRestart: I18nManager.isRTL !== rtl,
    };
  }, [locale, setLocale]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside <I18nProvider>');
  return ctx;
}
