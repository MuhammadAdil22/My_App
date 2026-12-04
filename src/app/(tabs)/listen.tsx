import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { AppButton, Card, MutedText, Screen, Title } from '@/components/ui';
import { useI18n } from '@/i18n/I18nProvider';
import { fill } from '@/i18n/format';
import { AUDIO_PROVIDER, RECITERS, getReciter } from '@/lib/quran/audio';
import { getChapter } from '@/lib/quran/data';
import { useQuran } from '@/lib/quran/QuranProvider';
import { fontFamily } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { minTouchTarget, spacing, typography } from '@/theme/tokens';

/** Reciters from Saudi Arabia. Each opens a list of the 114 surahs, streamed from MP3Quran.net. */
export default function ListenScreen() {
  const { t } = useI18n();
  const { colors } = useTheme();
  const { state } = useQuran();
  const last = state.lastListened;
  const lastReciter = last ? getReciter(last.reciter) : undefined;
  const lastChapter = last ? getChapter(last.surah) : undefined;

  return (
    <Screen>
      <Title>{t('listen.title')}</Title>
      <MutedText>{t('listen.intro')}</MutedText>

      {last && lastReciter && lastChapter ? (
        <AppButton
          label={fill(t('listen.continue'), { surah: lastChapter.transliteration, reciter: lastReciter.nameEn })}
          onPress={() => router.push(`/play/${last.reciter}/${last.surah}`)}
        />
      ) : null}

      <Card title={t('listen.reciters')}>
        <View>
          {RECITERS.map((r) => (
            <Pressable
              key={r.id}
              accessibilityRole="button"
              accessibilityLabel={fill(t('listen.open'), { name: r.nameEn })}
              onPress={() => router.push(`/reciter/${r.id}`)}
              android_ripple={{ color: colors.accent }}
              style={[styles.row, { borderTopColor: colors.border }]}
            >
              <View style={styles.names}>
                <Text style={[typography.body, { color: colors.text, fontWeight: '600' }]}>{r.nameEn}</Text>
                <Text style={{ color: colors.textMuted, fontFamily: fontFamily.quran, fontSize: 20, lineHeight: 36 }}>{r.nameAr}</Text>
              </View>
            </Pressable>
          ))}
        </View>
        <Text style={[typography.caption, { color: colors.textMuted }]}>
          {fill(t('listen.sourceNote'), { provider: AUDIO_PROVIDER.name })}
        </Text>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: minTouchTarget + 8,
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  names: { gap: 0 },
});
