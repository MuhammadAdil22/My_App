import React from 'react';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { AppButton, Card, MutedText, Screen, Title } from '@/components/ui';
import { useI18n } from '@/i18n/I18nProvider';
import { fill } from '@/i18n/format';
import type { StringKey } from '@/i18n/strings';
import { getReciter } from '@/lib/quran/audio';
import { getChapter } from '@/lib/quran/data';
import { useQuran } from '@/lib/quran/QuranProvider';

/**
 * Phase 1: the Home layout with every required section in place.
 * Sections show an honest empty state. Real data arrives with the features
 * that produce it (reading in Phase 3, audio in Phase 4, uploads in Phase 5-6).
 */
const SECTIONS: readonly StringKey[] = [
  'home.recentlyPlayed',
  'home.favoriteSurahs',
  'home.popularReciters',
  'home.dailyGoal',
  'home.recentUploads',
];

export default function HomeScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const { state } = useQuran();
  const read = state.lastRead;
  const readChapter = read ? getChapter(read.surah) : undefined;
  const heard = state.lastListened;
  const heardReciter = heard ? getReciter(heard.reciter) : undefined;
  const heardChapter = heard ? getChapter(heard.surah) : undefined;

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

      <Card title={t('home.continueReading')}>
        {read && readChapter ? (
          <AppButton
            label={fill(t('read.continue'), { name: readChapter.transliteration, ayah: read.ayah })}
            onPress={() => router.push(`/quran/${read.surah}?ayah=${read.ayah}`)}
          />
        ) : (
          <MutedText>{t('home.nothingYet')}</MutedText>
        )}
      </Card>

      <Card title={t('home.continueListening')}>
        {heard && heardReciter && heardChapter ? (
          <AppButton
            label={fill(t('listen.continue'), { surah: heardChapter.transliteration, reciter: heardReciter.nameEn })}
            onPress={() => router.push(`/play/${heard.reciter}/${heard.surah}`)}
          />
        ) : (
          <MutedText>{t('home.nothingYet')}</MutedText>
        )}
      </Card>

      {SECTIONS.map((key) => (
        <Card key={key} title={t(key)}>
          <MutedText>{t('home.nothingYet')}</MutedText>
        </Card>
      ))}
    </Screen>
  );
}
