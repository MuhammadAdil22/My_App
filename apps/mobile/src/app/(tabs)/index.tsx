import React from 'react';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { AppButton, Card, MutedText, Screen, Title } from '@/components/ui';
import { useI18n } from '@/i18n/I18nProvider';
import type { StringKey } from '@/i18n/strings';

/**
 * Phase 1: the Home layout with every required section in place.
 * Sections show an honest empty state. Real data arrives with the features
 * that produce it (reading in Phase 3, audio in Phase 4, uploads in Phase 5-6).
 */
const SECTIONS: readonly StringKey[] = [
  'home.continueReading',
  'home.continueListening',
  'home.recentlyPlayed',
  'home.favoriteSurahs',
  'home.popularReciters',
  'home.dailyGoal',
  'home.recentUploads',
];

export default function HomeScreen() {
  const { t } = useI18n();
  const router = useRouter();

  return (
    <Screen>
      <Title>QURAN CLOUD</Title>

      <Card title={t('home.libraries')}>
        <View style={{ gap: 12 }}>
          <AppButton label={t('home.publicLibrary')} onPress={() => router.navigate('/read')} />
          <AppButton
            label={t('home.personalLibrary')}
            variant="outline"
            onPress={() => router.navigate('/cloud')}
          />
        </View>
      </Card>

      {SECTIONS.map((key) => (
        <Card key={key} title={t(key)}>
          <MutedText>{t('home.nothingYet')}</MutedText>
        </Card>
      ))}
    </Screen>
  );
}
