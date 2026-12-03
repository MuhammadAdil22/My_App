import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { AppButton, Segmented } from '@/components/ui';
import { useI18n } from '@/i18n/I18nProvider';
import { fill } from '@/i18n/format';
import { LOCALES } from '@/i18n/strings';
import type { ItemPatch } from '@/lib/library/library';
import type { ContentLanguage, LibraryItem } from '@/lib/library/types';
import { formatBytes, formatTime } from '@/lib/library/validation';
import { useTheme } from '@/theme/ThemeProvider';
import { minTouchTarget, radius, spacing, typography } from '@/theme/tokens';

const languageOptions = LOCALES.map((l) => ({ value: l.code as ContentLanguage, label: l.nativeName }));

export function languageName(language: ContentLanguage | undefined): string {
  return LOCALES.find((l) => l.code === language)?.nativeName ?? '';
}

interface Props {
  item: LibraryItem;
  onOpen: () => void;
  /** Resolves to an error message to show, or null when saved. */
  onSave: (patch: ItemPatch) => Promise<string | null>;
  onDelete: () => void;
}

export function LibraryRow({ item, onOpen, onSave, onDelete }: Props) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(item.title);
  const [reciter, setReciter] = useState(item.reciter ?? '');
  const [language, setLanguage] = useState<ContentLanguage>(item.language ?? 'other');
  const [error, setError] = useState<string | null>(null);
  const audio = item.kind === 'audio';

  const startEditing = () => {
    setTitle(item.title);
    setReciter(item.reciter ?? '');
    setLanguage(item.language ?? 'other');
    setError(null);
    setEditing(true);
  };

  const save = async () => {
    const patch: ItemPatch = { title };
    if (audio) patch.reciter = reciter;
    else patch.language = language;
    const problem = await onSave(patch);
    if (problem) setError(problem);
    else setEditing(false);
  };

  const details = [audio ? item.reciter : languageName(item.language), formatBytes(item.sizeBytes)]
    .filter(Boolean)
    .join(' · ');

  let progress = '';
  if (audio) {
    if (item.positionSec && item.positionSec > 0) {
      progress = item.durationSec
        ? fill(t('cloud.progress.time'), { pos: formatTime(item.positionSec), total: formatTime(item.durationSec) })
        : formatTime(item.positionSec);
    }
  } else if (item.lastPage) {
    progress = item.pageCount
      ? fill(t('cloud.progress.page'), { page: item.lastPage, total: item.pageCount })
      : fill(t('cloud.progress.pageOnly'), { page: item.lastPage });
  }

  const inputStyle = [
    styles.input,
    typography.body,
    { color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceAlt },
  ];

  return (
    <View style={[styles.row, { borderTopColor: colors.border }]}>
      {editing ? (
        <View style={styles.form}>
          <Text style={[typography.caption, { color: colors.textMuted }]}>{t('cloud.titleField')}</Text>
          <TextInput
            accessibilityLabel={t('cloud.titleField')}
            value={title}
            onChangeText={setTitle}
            style={inputStyle}
            maxLength={200}
          />
          {audio ? (
            <>
              <Text style={[typography.caption, { color: colors.textMuted }]}>{t('cloud.reciterField')}</Text>
              <TextInput
                accessibilityLabel={t('cloud.reciterField')}
                value={reciter}
                onChangeText={setReciter}
                style={inputStyle}
                maxLength={200}
              />
            </>
          ) : (
            <Segmented
              accessibilityLabel={t('cloud.fileLanguage')}
              options={languageOptions}
              value={language === 'other' ? 'en' : language}
              onChange={setLanguage}
            />
          )}
          {error ? (
            <Text accessibilityLiveRegion="polite" style={[typography.caption, { color: colors.danger }]}>
              {error}
            </Text>
          ) : null}
          <View style={styles.buttons}>
            <AppButton label={t('cloud.save')} accessibilityLabel={`${t('cloud.save')} ${item.title}`} onPress={save} />
            <AppButton
              label={t('cloud.cancel')}
              accessibilityLabel={`${t('cloud.cancel')} ${item.title}`}
              variant="outline"
              onPress={() => setEditing(false)}
            />
          </View>
        </View>
      ) : (
        <>
          <Text style={[typography.heading, { color: colors.text }]} numberOfLines={2}>
            {item.title}
          </Text>
          <Text style={[typography.caption, { color: colors.textMuted }]}>{details}</Text>
          {progress ? <Text style={[typography.caption, { color: colors.accent }]}>{progress}</Text> : null}
          <View style={styles.buttons}>
            <AppButton label={t('cloud.open')} accessibilityLabel={`${t('cloud.open')} ${item.title}`} onPress={onOpen} />
            <AppButton
              label={t('cloud.edit')}
              accessibilityLabel={`${t('cloud.edit')} ${item.title}`}
              variant="outline"
              onPress={startEditing}
            />
            <AppButton
              label={t('cloud.delete')}
              accessibilityLabel={`${t('cloud.delete')} ${item.title}`}
              variant="outline"
              danger
              onPress={onDelete}
            />
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: spacing.md, gap: spacing.xs },
  form: { gap: spacing.sm },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
  input: {
    minHeight: minTouchTarget,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
  },
});
