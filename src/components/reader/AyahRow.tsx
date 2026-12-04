import React from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppButton } from '@/components/ui';
import { fill } from '@/i18n/format';
import { hasSajda, juzOf, pageOf } from '@/lib/quran/locate';
import { MAX_NOTE_LENGTH } from '@/lib/quran/userState';
import { fontFamily } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { minTouchTarget, radius, spacing, typography } from '@/theme/tokens';

export interface AyahItem {
  ayah: number;
  arabic: string;
  translation: string | null;
  footnote: string | null;
}

export interface AyahRowLabels {
  bookmark: string;
  removeBookmark: string;
  addNote: string;
  editNote: string;
  noteField: string;
  noteSave: string;
  noteDelete: string;
  noteCancel: string;
  noteLabel: string;
  footnote: string;
  hideFootnote: string;
  juzPage: string;
  sajdah: string;
  ayahLabel: string;
}

interface Props {
  surah: number;
  item: AyahItem;
  labels: AyahRowLabels;
  arabicSize: number;
  translationSize: number;
  /** Language of the chosen translation: ps, ur, en, or null for Arabic only. */
  translationLanguage: string | null;
  bookmarked: boolean;
  noteText: string | null;
  editing: boolean;
  draft: string;
  footnoteOpen: boolean;
  onBookmark: (ayah: number) => void;
  onEditNote: (ayah: number) => void;
  onDraftChange: (text: string) => void;
  onSaveNote: (ayah: number) => void;
  onDeleteNote: (ayah: number) => void;
  onCancelNote: () => void;
  onToggleFootnote: (ayah: number) => void;
}

function IconButton({
  icon,
  label,
  onPress,
  active = false,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  onPress: () => void;
  active?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      hitSlop={4}
      style={styles.iconButton}
    >
      <Ionicons name={icon} size={24} color={active ? colors.accent : colors.textMuted} />
    </Pressable>
  );
}

/** One ayah: number, Arabic text, translation, and the bookmark, note and footnote buttons. */
function AyahRowBase({
  surah,
  item,
  labels,
  arabicSize,
  translationSize,
  translationLanguage,
  bookmarked,
  noteText,
  editing,
  draft,
  footnoteOpen,
  onBookmark,
  onEditNote,
  onDraftChange,
  onSaveNote,
  onDeleteNote,
  onCancelNote,
  onToggleFootnote,
}: Props) {
  const { colors } = useTheme();
  const n = item.ayah;
  const rtlTranslation = translationLanguage === 'ps' || translationLanguage === 'ur';
  const translationStyle = {
    color: colors.text,
    fontSize: translationSize,
    lineHeight: Math.round(translationSize * (rtlTranslation ? 1.9 : 1.5)),
    fontFamily: rtlTranslation ? fontFamily.naskh : undefined,
    writingDirection: rtlTranslation ? ('rtl' as const) : ('ltr' as const),
  };
  const juz = juzOf(surah, n);
  const page = pageOf(surah, n);

  return (
    <View style={[styles.row, { borderBottomColor: colors.border }]}>
      <View style={styles.meta}>
        <View
          accessible
          accessibilityLabel={fill(labels.ayahLabel, { n })}
          style={[styles.badge, { borderColor: colors.accent }]}
        >
          <Text style={[typography.caption, { color: colors.accent, fontWeight: '700' }]}>{n}</Text>
        </View>
        <View style={styles.metaText}>
          <Text style={[typography.caption, { color: colors.textMuted }]}>
            {fill(labels.juzPage, { juz, page })}
          </Text>
          {hasSajda(surah, n) ? (
            <Text style={[typography.caption, { color: colors.accent, fontWeight: '700' }]}>{`۩ ${labels.sajdah}`}</Text>
          ) : null}
        </View>
        {item.footnote ? (
          <IconButton
            icon={footnoteOpen ? 'information-circle' : 'information-circle-outline'}
            label={fill(footnoteOpen ? labels.hideFootnote : labels.footnote, { n })}
            active={footnoteOpen}
            onPress={() => onToggleFootnote(n)}
          />
        ) : null}
        <IconButton
          icon={noteText !== null ? 'create' : 'create-outline'}
          label={fill(noteText !== null ? labels.editNote : labels.addNote, { n })}
          active={noteText !== null}
          onPress={() => onEditNote(n)}
        />
        <IconButton
          icon={bookmarked ? 'bookmark' : 'bookmark-outline'}
          label={fill(bookmarked ? labels.removeBookmark : labels.bookmark, { n })}
          active={bookmarked}
          onPress={() => onBookmark(n)}
        />
      </View>

      <Text
        style={{
          color: colors.text,
          fontFamily: fontFamily.quran,
          fontSize: arabicSize,
          lineHeight: Math.round(arabicSize * 2),
          writingDirection: 'rtl',
        }}
      >
        {item.arabic}
      </Text>

      {item.translation !== null ? <Text style={translationStyle}>{item.translation}</Text> : null}

      {footnoteOpen && item.footnote ? (
        <View style={[styles.footnote, { backgroundColor: colors.surfaceAlt }]}>
          <Text
            style={{
              color: colors.textMuted,
              fontSize: Math.max(13, translationSize - 3),
              lineHeight: Math.round(Math.max(13, translationSize - 3) * (rtlTranslation ? 1.9 : 1.5)),
              fontFamily: rtlTranslation ? fontFamily.naskh : undefined,
              writingDirection: translationStyle.writingDirection,
            }}
          >
            {item.footnote}
          </Text>
        </View>
      ) : null}

      {editing ? (
        <View style={[styles.noteBox, { borderColor: colors.border, backgroundColor: colors.surface }]}>
          <TextInput
            accessibilityLabel={fill(labels.noteField, { n })}
            value={draft}
            onChangeText={onDraftChange}
            multiline
            maxLength={MAX_NOTE_LENGTH}
            placeholderTextColor={colors.textMuted}
            style={[typography.body, styles.noteInput, { color: colors.text, borderColor: colors.border }]}
          />
          <View style={styles.noteButtons}>
            <AppButton label={labels.noteSave} onPress={() => onSaveNote(n)} />
            {noteText !== null ? <AppButton label={labels.noteDelete} variant="outline" danger onPress={() => onDeleteNote(n)} /> : null}
            <AppButton label={labels.noteCancel} variant="outline" onPress={onCancelNote} />
          </View>
        </View>
      ) : noteText !== null ? (
        <View style={[styles.noteBox, { borderColor: colors.accent, backgroundColor: colors.surface }]}>
          <Text style={[typography.caption, { color: colors.accent, fontWeight: '700' }]}>{labels.noteLabel}</Text>
          <Text style={[typography.body, { color: colors.text }]}>{noteText}</Text>
        </View>
      ) : null}
    </View>
  );
}

export const AyahRow = React.memo(AyahRowBase);

const styles = StyleSheet.create({
  row: {
    paddingVertical: spacing.lg,
    gap: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  meta: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  badge: {
    minWidth: 36,
    height: 36,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaText: { flex: 1 },
  iconButton: { width: minTouchTarget, height: minTouchTarget, alignItems: 'center', justifyContent: 'center' },
  footnote: { padding: spacing.md, borderRadius: radius.md },
  noteBox: { borderWidth: 1, borderRadius: radius.md, padding: spacing.md, gap: spacing.sm },
  noteInput: { minHeight: 80, borderWidth: 1, borderRadius: radius.sm, padding: spacing.sm, textAlignVertical: 'top' },
  noteButtons: { gap: spacing.sm },
});
