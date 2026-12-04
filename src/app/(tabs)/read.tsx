import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { AppButton, Card, MutedText, Screen, Segmented, Title } from '@/components/ui';
import { useI18n } from '@/i18n/I18nProvider';
import { fill } from '@/i18n/format';
import { chapters, getChapter } from '@/lib/quran/data';
import { JUZ_COUNT, PAGE_COUNT, juzStart, pageStart } from '@/lib/quran/locate';
import { useQuran } from '@/lib/quran/QuranProvider';
import { filterChapters, normalizeDigits, parseReference } from '@/lib/quran/search';
import type { Chapter } from '@/lib/quran/types';
import { fontFamily } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { minTouchTarget, radius, spacing, typography } from '@/theme/tokens';

type Mode = 'surah' | 'juz' | 'page';

export function openReader(surah: number, ayah?: number | null) {
  router.push(ayah ? `/quran/${surah}?ayah=${ayah}` : `/quran/${surah}`);
}

function Row({
  label,
  title,
  subtitle,
  badge,
  arabic,
  onPress,
}: {
  label: string;
  title: string;
  subtitle?: string;
  badge: string;
  arabic?: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      android_ripple={{ color: colors.accent }}
      style={[styles.row, { borderTopColor: colors.border }]}
    >
      <View style={[styles.badge, { borderColor: colors.accent }]}>
        <Text style={[typography.caption, { color: colors.accent, fontWeight: '700' }]}>{badge}</Text>
      </View>
      <View style={styles.rowText}>
        <Text style={[typography.body, { color: colors.text, fontWeight: '600' }]}>{title}</Text>
        {subtitle ? <Text style={[typography.caption, { color: colors.textMuted }]}>{subtitle}</Text> : null}
      </View>
      {arabic ? <Text style={{ color: colors.text, fontFamily: fontFamily.quran, fontSize: 22, lineHeight: 40 }}>{arabic}</Text> : null}
    </Pressable>
  );
}

export default function ReadScreen() {
  const { t } = useI18n();
  const { colors } = useTheme();
  const { state } = useQuran();
  const [mode, setMode] = useState<Mode>('surah');
  const [query, setQuery] = useState('');
  const [pageText, setPageText] = useState('');
  const [pageError, setPageError] = useState(false);

  const ref = parseReference(query);
  const lastChapter = state.lastRead ? getChapter(state.lastRead.surah) : undefined;

  const typeLabel = (c: Chapter) => t(c.type === 'meccan' ? 'read.meccan' : 'read.medinan');

  const goToPage = () => {
    const n = Number(normalizeDigits(pageText).trim());
    const start = Number.isInteger(n) ? pageStart(n) : undefined;
    if (!start) {
      setPageError(true);
      return;
    }
    setPageError(false);
    openReader(start.surah, start.ayah);
  };

  let searchResult: React.ReactNode = null;
  if (ref.kind === 'invalid') {
    const c = ref.surah ? getChapter(ref.surah) : undefined;
    searchResult = (
      <Text accessibilityLiveRegion="polite" style={[typography.body, { color: colors.danger }]}>
        {ref.reason === 'surah' ? t('read.badSurah') : fill(t('read.badAyah'), { surah: ref.surah ?? '', n: c?.verses ?? '' })}
      </Text>
    );
  } else if (ref.kind === 'go') {
    const c = getChapter(ref.surah)!;
    const target = ref.ayah ? `${c.id}:${ref.ayah}` : String(c.id);
    searchResult = (
      <AppButton
        label={fill(t('read.openSurah'), { n: target, name: c.transliteration })}
        onPress={() => openReader(ref.surah, ref.ayah)}
      />
    );
  }

  const matches = ref.kind === 'text' || ref.kind === 'empty' ? filterChapters(query) : [];

  return (
    <Screen>
      <Title>{t('read.title')}</Title>

      {state.lastRead && lastChapter ? (
        <AppButton
          label={fill(t('read.continue'), { name: lastChapter.transliteration, ayah: state.lastRead.ayah })}
          onPress={() => openReader(state.lastRead!.surah, state.lastRead!.ayah)}
        />
      ) : null}

      <View style={{ gap: spacing.sm }}>
        <TextInput
          accessibilityLabel={t('read.searchLabel')}
          placeholder={t('read.searchLabel')}
          placeholderTextColor={colors.textMuted}
          value={query}
          onChangeText={setQuery}
          returnKeyType="go"
          autoCapitalize="none"
          autoCorrect={false}
          onSubmitEditing={() => {
            if (ref.kind === 'go') openReader(ref.surah, ref.ayah);
          }}
          style={[
            typography.body,
            styles.input,
            { color: colors.text, borderColor: colors.border, backgroundColor: colors.surface },
          ]}
        />
        <Text style={[typography.caption, { color: colors.textMuted }]}>{t('read.searchHint')}</Text>
        {searchResult}
      </View>

      {ref.kind === 'empty' || ref.kind === 'text' ? (
        <Segmented
          accessibilityLabel={t('read.browseBy')}
          value={mode}
          onChange={setMode}
          options={[
            { value: 'surah', label: t('read.tabSurah') },
            { value: 'juz', label: t('read.tabJuz') },
            { value: 'page', label: t('read.tabPage') },
          ]}
        />
      ) : null}

      {(ref.kind === 'empty' || ref.kind === 'text') && mode === 'surah' ? (
        <View>
          {matches.length === 0 ? (
            <MutedText>{fill(t('read.noMatch'), { q: query.trim() })}</MutedText>
          ) : (
            matches.map((c) => (
              <Row
                key={c.id}
                label={fill(t('read.openSurah'), { n: c.id, name: c.transliteration })}
                badge={String(c.id)}
                title={c.transliteration}
                subtitle={`${c.meaning} · ${fill(t('read.surahInfo'), { type: typeLabel(c), n: c.verses })}`}
                arabic={c.arabic}
                onPress={() => openReader(c.id)}
              />
            ))
          )}
        </View>
      ) : null}

      {(ref.kind === 'empty' || ref.kind === 'text') && mode === 'juz' ? (
        <View>
          {Array.from({ length: JUZ_COUNT }, (_, i) => i + 1).map((n) => {
            const s = juzStart(n)!;
            const c = chapters[s.surah - 1]!;
            return (
              <Row
                key={n}
                label={fill(t('read.openJuz'), { n })}
                badge={String(n)}
                title={fill(t('read.juzRow'), { n })}
                subtitle={fill(t('read.startsAt'), { name: c.transliteration, ayah: s.ayah })}
                onPress={() => openReader(s.surah, s.ayah)}
              />
            );
          })}
        </View>
      ) : null}

      {(ref.kind === 'empty' || ref.kind === 'text') && mode === 'page' ? (
        <Card>
          <TextInput
            accessibilityLabel={t('read.pageLabel')}
            placeholder={t('read.pageLabel')}
            placeholderTextColor={colors.textMuted}
            value={pageText}
            onChangeText={(v) => {
              setPageText(v);
              setPageError(false);
            }}
            keyboardType="number-pad"
            returnKeyType="go"
            onSubmitEditing={goToPage}
            style={[typography.body, styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surface }]}
          />
          {pageError ? (
            <Text accessibilityLiveRegion="polite" style={[typography.body, { color: colors.danger }]}>
              {t('read.badPage')}
            </Text>
          ) : null}
          <AppButton label={t('read.go')} accessibilityLabel={fill(t('read.openPage'), { n: pageText.trim() })} onPress={goToPage} />
        </Card>
      ) : null}

      <Card title={t('read.bookmarks')}>
        {state.bookmarks.length === 0 ? (
          <MutedText>{t('read.noBookmarks')}</MutedText>
        ) : (
          state.bookmarks.map((b) => {
            const c = getChapter(b.surah)!;
            return (
              <Row
                key={`${b.surah}:${b.ayah}`}
                label={fill(t('read.openBookmark'), { name: c.transliteration, ayah: b.ayah })}
                badge={`${b.surah}:${b.ayah}`}
                title={c.transliteration}
                subtitle={fill(t('reader.ayahLabel'), { n: b.ayah })}
                onPress={() => openReader(b.surah, b.ayah)}
              />
            );
          })
        )}
      </Card>

      <AppButton label={t('read.sources')} variant="outline" onPress={() => router.push('/quran/sources')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  input: {
    minHeight: minTouchTarget,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
  },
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
    paddingHorizontal: spacing.xs,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: { flex: 1 },
});
