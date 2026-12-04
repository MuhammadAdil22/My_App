import React from 'react';
import Constants from 'expo-constants';
import { Card, MutedText, Screen, Segmented, Title } from '@/components/ui';
import { useI18n } from '@/i18n/I18nProvider';
import { LOCALES } from '@/i18n/strings';
import { useTheme } from '@/theme/ThemeProvider';
import type { ThemeMode } from '@/theme/tokens';

export default function ProfileScreen() {
  const { t, locale, setLocale, needsRestart } = useI18n();
  const { mode, setMode } = useTheme();

  const themeOptions: { value: ThemeMode; label: string }[] = [
    { value: 'system', label: t('profile.theme.system') },
    { value: 'light', label: t('profile.theme.light') },
    { value: 'dark', label: t('profile.theme.dark') },
  ];
  const localeOptions = LOCALES.map((l) => ({ value: l.code, label: l.nativeName }));

  return (
    <Screen>
      <Title>{t('profile.title')}</Title>

      <Card title={t('profile.appearance')}>
        <Segmented
          accessibilityLabel={t('profile.appearance')}
          options={themeOptions}
          value={mode}
          onChange={setMode}
        />
      </Card>

      <Card title={t('profile.language')}>
        <Segmented
          accessibilityLabel={t('profile.language')}
          options={localeOptions}
          value={locale}
          onChange={setLocale}
        />
        {needsRestart ? <MutedText>{t('profile.restartForDirection')}</MutedText> : null}
      </Card>

      <MutedText>
        {t('profile.version')} {Constants.expoConfig?.version ?? '0.1.0'}
      </MutedText>
    </Screen>
  );
}
