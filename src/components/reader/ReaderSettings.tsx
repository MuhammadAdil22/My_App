import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { AppButton } from '@/components/ui';
import { useI18n } from '@/i18n/I18nProvider';
import { fill } from '@/i18n/format';
import { ARABIC_EDITION_ID, getEditionMeta, translationEditions } from '@/lib/quran/data';
import { useQuran } from '@/lib/quran/QuranProvider';
import { FONT_LIMITS } from '@/lib/quran/userState';
import { useTheme } from '@/theme/ThemeProvider';
import { minTouchTarget, radius, spacing, typography } from '@/theme/tokens';

function SizeControl({
  caption,
  value,
  smallerLabel,
  largerLabel,
  min,
  max,
  step,
  onChange,
}: {
  caption: string;
  value: number;
  smallerLabel: string;
  largerLabel: string;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.sizeRow}>
      <Text style={[typography.body, { color: colors.text, flex: 1 }]}>{`${caption}: ${value}`}</Text>
      <AppButton label="−" accessibilityLabel={smallerLabel} variant="outline" disabled={value <= min} onPress={() => onChange(value - step)} />
      <AppButton label="+" accessibilityLabel={largerLabel} variant="outline" disabled={value >= max} onPress={() => onChange(value + step)} />
    </View>
  );
}

/** The panel behind the "Aa" button: which translation to show, text sizes, and where the text comes from. */
export function ReaderSettings() {
  const { t } = useI18n();
  const { colors } = useTheme();
  const { state, dispatch } = useQuran();
  const arabic = getEditionMeta(ARABIC_EDITION_ID);
  const chosen = state.translationId ? getEditionMeta(state.translationId) : undefined;

  const options: { id: string | null; label: string }[] = [
    { id: null, label: t('reader.noTranslation') },
    ...translationEditions.map((e) => ({ id: e.id, label: e.label })),
  ];

  return (
    <ScrollView
      style={[styles.panel, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>
        {t('reader.translation')}
      </Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={t('reader.translation')}>
        {options.map((o) => {
          const selected = o.id === state.translationId;
          return (
            <Pressable
              key={o.id ?? 'none'}
              accessibilityRole="radio"
              accessibilityLabel={o.label}
              accessibilityState={{ selected }}
              onPress={() => dispatch({ type: 'setTranslation', id: o.id })}
              style={[styles.option, { borderColor: selected ? colors.primary : colors.border }]}
            >
              <View style={[styles.radio, { borderColor: colors.primary }]}>
                {selected ? <View style={[styles.radioDot, { backgroundColor: colors.primary }]} /> : null}
              </View>
              <Text style={[typography.body, { color: colors.text, flex: 1 }]}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <SizeControl
        caption={t('reader.arabicSize')}
        value={state.arabicSize}
        smallerLabel={t('reader.arabicSmaller')}
        largerLabel={t('reader.arabicLarger')}
        {...FONT_LIMITS.arabic}
        onChange={(size) => dispatch({ type: 'setArabicSize', size })}
      />
      <SizeControl
        caption={t('reader.translationSize')}
        value={state.translationSize}
        smallerLabel={t('reader.translationSmaller')}
        largerLabel={t('reader.translationLarger')}
        {...FONT_LIMITS.translation}
        onChange={(size) => dispatch({ type: 'setTranslationSize', size })}
      />

      <View style={styles.sources}>
        {arabic ? (
          <Text style={[typography.caption, { color: colors.textMuted }]}>
            {fill(t('reader.arabicSource'), { label: arabic.label })}
          </Text>
        ) : null}
        {chosen ? (
          <Text style={[typography.caption, { color: colors.textMuted }]}>
            {fill(t('reader.translationSource'), { label: chosen.label })}
            {chosen.version ? ` · ${fill(t('reader.version'), { v: chosen.version })}` : ''}
          </Text>
        ) : null}
      </View>
      <AppButton label={t('reader.seeCredits')} variant="outline" onPress={() => router.push('/quran/sources')} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  panel: { maxHeight: 420, borderBottomWidth: StyleSheet.hairlineWidth },
  content: { padding: spacing.lg, gap: spacing.md },
  option: {
    minHeight: minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.sm,
  },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 10, height: 10, borderRadius: 5 },
  sizeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  sources: { gap: spacing.xs },
});
