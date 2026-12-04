import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import Pdf, { type PdfRef } from 'react-native-pdf';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppButton } from '@/components/ui';
import { useI18n } from '@/i18n/I18nProvider';
import { fill } from '@/i18n/format';
import { useLibrary } from '@/lib/library/LibraryProvider';
import { useTheme } from '@/theme/ThemeProvider';
import { minTouchTarget, radius, spacing, typography } from '@/theme/tokens';

const SAVE_DELAY_MS = 600;

/** Opens one of your own PDFs and remembers the page where you stopped. */
export default function PdfScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useI18n();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { library, ready } = useLibrary();
  const item = ready ? library.get(String(id)) : undefined;

  const pdfRef = useRef<PdfRef>(null);
  // The page to open at is decided once, so saving progress never re-opens the document.
  const [startPage] = useState(() => item?.lastPage ?? 1);
  const [page, setPage] = useState(startPage);
  const [total, setTotal] = useState(item?.pageCount ?? 0);
  const [failed, setFailed] = useState(false);
  const [jump, setJump] = useState('');

  // Progress is saved shortly after the last page change, and straight away
  // when the screen closes or the app goes to the background.
  const pending = useRef<{ page: number; total: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const itemId = item?.id;

  const flush = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const p = pending.current;
    pending.current = null;
    if (p && itemId) void library.setProgress(itemId, { lastPage: p.page, pageCount: p.total || undefined });
  }, [library, itemId]);

  const schedule = useCallback(
    (nextPage: number, nextTotal: number) => {
      pending.current = { page: nextPage, total: nextTotal };
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(flush, SAVE_DELAY_MS);
    },
    [flush],
  );

  useEffect(() => () => flush(), [flush]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') flush();
    });
    return () => sub.remove();
  }, [flush]);

  const goTo = (target: number) => {
    const last = total > 0 ? total : target;
    const clamped = Math.min(Math.max(1, Math.floor(target)), last);
    pdfRef.current?.setPage(clamped);
  };

  const submitJump = () => {
    const n = Number.parseInt(jump, 10);
    if (Number.isFinite(n)) goTo(n);
    setJump('');
  };

  const header = (
    <View style={[styles.header, { paddingTop: insets.top + spacing.sm, backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
      <AppButton label={t('common.back')} variant="outline" onPress={() => router.back()} />
      <Text style={[typography.heading, styles.title, { color: colors.text }]} numberOfLines={1}>
        {item?.title ?? ''}
      </Text>
    </View>
  );

  if (!item || failed) {
    return (
      <View style={[styles.fill, { backgroundColor: colors.background }]}>
        {header}
        <View style={styles.message}>
          <Text accessibilityLiveRegion="polite" style={[typography.body, { color: colors.text }]}>
            {failed ? t('pdf.error') : t('common.notFound')}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.fill, { backgroundColor: colors.reading }]}>
      {header}
      <Pdf
        ref={pdfRef}
        source={{ uri: library.fileUri(item) }}
        page={startPage}
        trustAllCerts={false}
        fitPolicy={0}
        style={[styles.fill, { backgroundColor: colors.reading }]}
        onLoadComplete={(pages) => {
          setTotal(pages);
          schedule(page, pages);
        }}
        onPageChanged={(current, pages) => {
          setPage(current);
          setTotal(pages);
          schedule(current, pages);
        }}
        onError={() => setFailed(true)}
      />
      <View
        style={[
          styles.controls,
          { paddingBottom: insets.bottom + spacing.sm, backgroundColor: colors.surface, borderTopColor: colors.border },
        ]}
      >
        <AppButton
          label="‹"
          accessibilityLabel={t('pdf.prev')}
          variant="outline"
          disabled={page <= 1}
          onPress={() => goTo(page - 1)}
        />
        <Text
          accessibilityLiveRegion="polite"
          style={[typography.body, { color: colors.text, flexShrink: 1, textAlign: 'center' }]}
        >
          {total > 0 ? fill(t('pdf.page'), { page, total }) : String(page)}
        </Text>
        <AppButton
          label="›"
          accessibilityLabel={t('pdf.next')}
          variant="outline"
          disabled={total > 0 && page >= total}
          onPress={() => goTo(page + 1)}
        />
        <TextInput
          accessibilityLabel={t('pdf.goTo')}
          placeholder="#"
          placeholderTextColor={colors.textMuted}
          keyboardType="number-pad"
          value={jump}
          onChangeText={setJump}
          onSubmitEditing={submitJump}
          returnKeyType="go"
          style={[
            styles.jumpInput,
            typography.body,
            { color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceAlt },
          ]}
        />
        <AppButton label={t('pdf.go')} variant="outline" onPress={submitJump} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: { flex: 1 },
  message: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  jumpInput: {
    minWidth: 72,
    minHeight: minTouchTarget,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    textAlign: 'center',
  },
});
