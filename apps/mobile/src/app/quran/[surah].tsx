import React, { useCallback, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { AyahRow, type AyahItem, type AyahRowLabels } from '@/components/reader/AyahRow';
import { ReaderSettings } from '@/components/reader/ReaderSettings';
import { ScreenHeader } from '@/components/ScreenHeader';
import { AppButton } from '@/components/ui';
import { useI18n } from '@/i18n/I18nProvider';
import { fill } from '@/i18n/format';
import { splitBismillah } from '@/lib/quran/bismillah';
import { ARABIC_EDITION_ID, getChapter, getEdition, getEditionMeta, meta } from '@/lib/quran/data';
import { useQuran } from '@/lib/quran/QuranProvider';
import { ayahKey } from '@/lib/quran/userState';
import type { Chapter } from '@/lib/quran/types';
import { fontFamily } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing, typography } from '@/theme/tokens';

/** What the list reports about the rows currently on screen. */
interface ViewableRows {
  viewableItems: { item?: unknown }[];
}

/** Reads one surah: Arabic text, the chosen translation, bookmarks, notes and footnotes. */
export default function ReaderRoute() {
  const { surah, ayah } = useLocalSearchParams<{ surah: string; ayah?: string }>();
  const { t } = useI18n();
  const { colors } = useTheme();
  const chapter = getChapter(Number(surah));
  if (!chapter) {
    return (
      <View style={[styles.fill, { backgroundColor: colors.background }]}>
        <ScreenHeader />
        <View style={styles.centered}>
          <Text accessibilityLiveRegion="polite" style={[typography.body, { color: colors.text }]}>
            {t('reader.notFound')}
          </Text>
        </View>
      </View>
    );
  }
  const start = Number(ayah);
  const startAyah = Number.isInteger(start) && start >= 1 && start <= chapter.verses ? start : 1;
  // The key makes a fresh reader for each surah, with its own scroll position.
  return <Reader key={chapter.id} chapter={chapter} startAyah={startAyah} />;
}

function Reader({ chapter, startAyah }: { chapter: Chapter; startAyah: number }) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const { state, dispatch, bookmarkKeys, ready } = useQuran();
  const surah = chapter.id;

  const [showSettings, setShowSettings] = useState(false);
  const [openFootnotes, setOpenFootnotes] = useState<ReadonlySet<number>>(new Set());
  const [editing, setEditing] = useState<number | null>(null);
  const [draft, setDraft] = useState('');

  const translationMeta = state.translationId ? getEditionMeta(state.translationId) : undefined;
  const translationLanguage = translationMeta?.language ?? null;

  // The Arabic and translation text, exactly as stored. Only the Bismillah is cut off the first ayah of a surah, for display.
  const { items, hasBismillahHeading } = useMemo(() => {
    const arabicVerses = getEdition(ARABIC_EDITION_ID).verses[surah - 1] ?? [];
    const translation = state.translationId ? getEdition(state.translationId) : null;
    const translated = translation?.verses[surah - 1];
    const split = splitBismillah(surah, arabicVerses[0] ?? '', meta.bismillah);
    const list: AyahItem[] = arabicVerses.map((text, i) => ({
      ayah: i + 1,
      arabic: i === 0 ? split.text : text,
      translation: translated ? (translated[i] ?? null) : null,
      footnote: translation?.notes?.[ayahKey(surah, i + 1)] ?? null,
    }));
    return { items: list, hasBismillahHeading: split.hasHeading };
  }, [surah, state.translationId]);

  const labels = useMemo<AyahRowLabels>(
    () => ({
      bookmark: t('reader.bookmark'),
      removeBookmark: t('reader.removeBookmark'),
      addNote: t('reader.note'),
      editNote: t('reader.editNote'),
      noteField: t('reader.noteField'),
      noteSave: t('reader.noteSave'),
      noteDelete: t('reader.noteDelete'),
      noteCancel: t('reader.noteCancel'),
      noteLabel: t('reader.noteLabel'),
      footnote: t('reader.footnote'),
      hideFootnote: t('reader.hideFootnote'),
      juzPage: t('reader.juzPage'),
      sajdah: t('reader.sajdah'),
      ayahLabel: t('reader.ayahLabel'),
    }),
    [t],
  );

  const onBookmark = useCallback(
    (ayah: number) => dispatch({ type: 'toggleBookmark', surah, ayah, at: Date.now() }),
    [dispatch, surah],
  );
  const onEditNote = useCallback(
    (ayah: number) => {
      setEditing(ayah);
      setDraft(state.notes[ayahKey(surah, ayah)]?.text ?? '');
    },
    [state.notes, surah],
  );
  const onSaveNote = useCallback(
    (ayah: number) => {
      dispatch({ type: 'setNote', surah, ayah, text: draft, at: Date.now() });
      setEditing(null);
    },
    [dispatch, surah, draft],
  );
  const onDeleteNote = useCallback(
    (ayah: number) => {
      dispatch({ type: 'setNote', surah, ayah, text: '', at: Date.now() });
      setEditing(null);
    },
    [dispatch, surah],
  );
  const onCancelNote = useCallback(() => setEditing(null), []);
  const onToggleFootnote = useCallback((ayah: number) => {
    setOpenFootnotes((prev) => {
      const next = new Set(prev);
      if (next.has(ayah)) next.delete(ayah);
      else next.add(ayah);
      return next;
    });
  }, []);

  // Remember the first ayah on screen as the place to continue from.
  const dispatchRef = useRef(dispatch);
  dispatchRef.current = dispatch;
  const onViewableItemsChanged = useRef(({ viewableItems }: ViewableRows) => {
    const first = viewableItems.map((v) => (v.item as AyahItem | undefined)?.ayah).filter((a): a is number => typeof a === 'number');
    if (first.length > 0) dispatchRef.current({ type: 'setLastRead', surah, ayah: Math.min(...first) });
  }).current;
  const viewabilityConfig = useRef({ itemVisiblePercentThreshold: 40 }).current;

  // Jump to the requested ayah once the list has been measured. Long jumps may need a second try.
  const listRef = useRef<FlatList<AyahItem>>(null);
  const jumped = useRef(startAyah === 1);
  const attempts = useRef(0);
  const jump = useCallback(() => {
    try {
      listRef.current?.scrollToIndex({ index: startAyah - 1, animated: false });
    } catch {
      // The row is not measured yet; onScrollToIndexFailed handles it.
    }
  }, [startAyah]);
  const onContentSizeChange = useCallback(() => {
    if (jumped.current) return;
    jumped.current = true;
    jump();
  }, [jump]);
  const onScrollToIndexFailed = useCallback(
    (info: { index: number; averageItemLength: number }) => {
      if (attempts.current++ >= 6) return;
      listRef.current?.scrollToOffset({ offset: info.averageItemLength * info.index, animated: false });
      setTimeout(jump, 120);
    },
    [jump],
  );

  const prev = getChapter(surah - 1);
  const next = getChapter(surah + 1);

  const renderItem = useCallback(
    ({ item }: { item: AyahItem }) => (
      <AyahRow
        surah={surah}
        item={item}
        labels={labels}
        arabicSize={state.arabicSize}
        translationSize={state.translationSize}
        translationLanguage={translationLanguage}
        bookmarked={bookmarkKeys.has(ayahKey(surah, item.ayah))}
        noteText={state.notes[ayahKey(surah, item.ayah)]?.text ?? null}
        editing={editing === item.ayah}
        draft={draft}
        footnoteOpen={openFootnotes.has(item.ayah)}
        onBookmark={onBookmark}
        onEditNote={onEditNote}
        onDraftChange={setDraft}
        onSaveNote={onSaveNote}
        onDeleteNote={onDeleteNote}
        onCancelNote={onCancelNote}
        onToggleFootnote={onToggleFootnote}
      />
    ),
    [
      surah, labels, state.arabicSize, state.translationSize, state.notes, translationLanguage, bookmarkKeys,
      editing, draft, openFootnotes, onBookmark, onEditNote, onSaveNote, onDeleteNote, onCancelNote, onToggleFootnote,
    ],
  );

  const banner = (
    <View style={[styles.banner, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Text accessibilityRole="header" style={{ color: colors.text, fontFamily: fontFamily.quran, fontSize: 38, lineHeight: 70 }}>
        {chapter.arabic}
      </Text>
      <Text style={[typography.heading, { color: colors.text }]}>{`${chapter.id}. ${chapter.transliteration}`}</Text>
      <Text style={[typography.caption, { color: colors.textMuted }]}>
        {`${chapter.meaning} · ${fill(t('read.surahInfo'), { type: t(chapter.type === 'meccan' ? 'read.meccan' : 'read.medinan'), n: chapter.verses })}`}
      </Text>
      {hasBismillahHeading ? (
        <Text
          accessibilityLabel={t('reader.bismillah')}
          style={{ color: colors.text, fontFamily: fontFamily.quran, fontSize: state.arabicSize, lineHeight: Math.round(state.arabicSize * 2), marginTop: spacing.md, writingDirection: 'rtl' }}
        >
          {meta.bismillah}
        </Text>
      ) : null}
    </View>
  );

  const footer = (
    <View style={styles.footer}>
      {next ? (
        <AppButton
          label={fill(t('reader.nextSurah'), { name: next.transliteration })}
          onPress={() => router.replace(`/quran/${next.id}`)}
        />
      ) : null}
      {prev ? (
        <AppButton
          label={fill(t('reader.prevSurah'), { name: prev.transliteration })}
          variant="outline"
          onPress={() => router.replace(`/quran/${prev.id}`)}
        />
      ) : null}
    </View>
  );

  return (
    <View style={[styles.fill, { backgroundColor: colors.reading }]}>
      <ScreenHeader
        title={chapter.transliteration}
        right={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('reader.settings')}
            accessibilityState={{ expanded: showSettings }}
            onPress={() => setShowSettings((v) => !v)}
            style={[styles.aa, { borderColor: colors.primary, backgroundColor: showSettings ? colors.primary : 'transparent' }]}
          >
            <Text style={[typography.body, { fontWeight: '700', color: showSettings ? colors.onPrimary : colors.primary }]}>Aa</Text>
          </Pressable>
        }
      />
      {showSettings ? <ReaderSettings /> : null}
      {ready ? (
        <FlatList
          ref={listRef}
          testID="reader-list"
          data={items}
          keyExtractor={(i) => String(i.ayah)}
          renderItem={renderItem}
          extraData={renderItem}
          ListHeaderComponent={banner}
          ListFooterComponent={footer}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          initialNumToRender={8}
          windowSize={9}
          onContentSizeChange={onContentSizeChange}
          onScrollToIndexFailed={onScrollToIndexFailed}
          onViewableItemsChanged={onViewableItemsChanged}
          viewabilityConfig={viewabilityConfig}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  listContent: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl },
  banner: {
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
  },
  footer: { gap: spacing.md, paddingTop: spacing.xl },
  aa: { minWidth: 48, minHeight: 48, borderRadius: radius.pill, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
});
