import React from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { ScreenHeader } from '@/components/ScreenHeader';
import { useI18n } from '@/i18n/I18nProvider';
import { fill } from '@/i18n/format';
import { formatTime } from '@/lib/library/validation';
import { AUDIO_PROVIDER, getReciter } from '@/lib/quran/audio';
import { chapters } from '@/lib/quran/data';
import { useQuran } from '@/lib/quran/QuranProvider';
import { listenKey } from '@/lib/quran/userState';
import { fontFamily } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { minTouchTarget, radius, spacing, typography } from '@/theme/tokens';

/** The 114 surahs of one reciter. Pressing a surah opens the player. */
export default function ReciterScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { t } = useI18n();
  const { colors } = useTheme();
  const { state } = useQuran();
  const reciter = getReciter(slug);

  if (!reciter) {
    return (
      <View style={[styles.fill, { backgroundColor: colors.background }]}>
        <ScreenHeader />
        <View style={styles.centered}>
          <Text accessibilityLiveRegion="polite" style={[typography.body, { color: colors.text }]}>
            {t('listen.noReciterOrSurah')}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.fill, { backgroundColor: colors.background }]}>
      <ScreenHeader title={reciter.nameEn} />
      <FlatList
        data={chapters}
        keyExtractor={(c) => String(c.id)}
        contentContainerStyle={styles.list}
        initialNumToRender={30}
        ListHeaderComponent={
          <View style={styles.intro}>
            <Text style={{ color: colors.text, fontFamily: fontFamily.quran, fontSize: 30, lineHeight: 56, textAlign: 'center' }}>
              {reciter.nameAr}
            </Text>
            <Text style={[typography.caption, { color: colors.textMuted, textAlign: 'center' }]}>
              {fill(t('listen.recording'), { recitation: reciter.recitation })}
            </Text>
            <Text style={[typography.caption, { color: colors.textMuted, textAlign: 'center' }]}>
              {fill(t('listen.sourceNote'), { provider: AUDIO_PROVIDER.name })}
            </Text>
          </View>
        }
        renderItem={({ item: c }) => {
          const saved = state.listenPositions[listenKey(reciter.id, c.id)];
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={fill(t('listen.playSurah'), { surah: c.transliteration, reciter: reciter.nameEn })}
              onPress={() => router.push(`/play/${reciter.id}/${c.id}`)}
              android_ripple={{ color: colors.accent }}
              style={[styles.row, { borderTopColor: colors.border }]}
            >
              <View style={[styles.badge, { borderColor: colors.accent }]}>
                <Text style={[typography.caption, { color: colors.accent, fontWeight: '700' }]}>{c.id}</Text>
              </View>
              <View style={styles.rowText}>
                <Text style={[typography.body, { color: colors.text, fontWeight: '600' }]}>{c.transliteration}</Text>
                <Text style={[typography.caption, { color: colors.textMuted }]}>
                  {saved ? fill(t('listen.stoppedAt'), { pos: formatTime(saved) }) : c.meaning}
                </Text>
              </View>
              <Text style={{ color: colors.text, fontFamily: fontFamily.quran, fontSize: 22, lineHeight: 40 }}>{c.arabic}</Text>
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl },
  intro: { gap: spacing.xs, paddingVertical: spacing.lg },
  row: {
    minHeight: minTouchTarget + 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  badge: {
    minWidth: 40,
    height: 40,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: { flex: 1 },
});
