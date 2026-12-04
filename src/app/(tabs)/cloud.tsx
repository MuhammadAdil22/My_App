import React, { useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { router } from 'expo-router';
import { LibraryRow } from '@/components/LibraryRow';
import { AppButton, Card, MutedText, Screen, Segmented, Title } from '@/components/ui';
import { useI18n } from '@/i18n/I18nProvider';
import { fill } from '@/i18n/format';
import { LOCALES } from '@/i18n/strings';
import type { ItemPatch } from '@/lib/library/library';
import { useLibrary } from '@/lib/library/LibraryProvider';
import {
  LibraryError,
  type ContentLanguage,
  type ImportOutcome,
  type LibraryItem,
  type LibraryKind,
} from '@/lib/library/types';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing, typography } from '@/theme/tokens';

const quranLanguages = LOCALES.map((l) => ({ value: l.code as ContentLanguage, label: l.nativeName }));

const sections: { kind: LibraryKind; title: string; add: string }[] = [
  { kind: 'quran', title: 'cloud.quranPdfs', add: 'cloud.addQuran' },
  { kind: 'book', title: 'cloud.books', add: 'cloud.addBook' },
  { kind: 'audio', title: 'cloud.audio', add: 'cloud.addAudio' },
];

/** Your own files on this phone: Quran PDFs, books and MP3 recordings. */
export default function CloudScreen() {
  const { t } = useI18n();
  const { colors } = useTheme();
  const { library, services, items, loadError } = useLibrary();
  const [busy, setBusy] = useState<LibraryKind | null>(null);
  const [messages, setMessages] = useState<Partial<Record<LibraryKind, string>>>({});
  const [quranLanguage, setQuranLanguage] = useState<ContentLanguage>('ps');

  const setMessage = (kind: LibraryKind, text: string | undefined) =>
    setMessages((m) => ({ ...m, [kind]: text }));

  const reason = (error: LibraryError): string => {
    switch (error.code) {
      case 'unsupported':
        return t('cloud.err.unsupported');
      case 'empty':
        return t('cloud.err.empty');
      case 'too-large':
        return t('cloud.err.tooLarge');
      case 'duplicate':
        return fill(t('cloud.err.duplicate'), { title: error.existingTitle ?? '' });
      case 'storage':
        return t('cloud.err.storage');
      default:
        return t('cloud.err.generic');
    }
  };

  const summarize = (outcome: ImportOutcome): string => {
    const lines: string[] = [];
    if (outcome.added.length > 0) lines.push(fill(t('cloud.summary.added'), { n: outcome.added.length }));
    if (outcome.failed.length > 0) {
      lines.push(fill(t('cloud.summary.skipped'), { n: outcome.failed.length }));
      for (const f of outcome.failed) lines.push(`• ${f.name}: ${reason(f.error)}`);
    }
    return lines.join('\n');
  };

  const addFiles = async (kind: LibraryKind) => {
    if (busy) return;
    setBusy(kind);
    setMessage(kind, undefined);
    try {
      const picked = await services.picker.pick(kind);
      if (picked.length === 0) return;
      const outcome = await library.importFiles(
        kind,
        picked,
        kind === 'quran' ? { language: quranLanguage } : undefined,
      );
      setMessage(kind, summarize(outcome));
    } catch {
      setMessage(kind, t('cloud.err.generic'));
    } finally {
      setBusy(null);
    }
  };

  const saveItem = async (item: LibraryItem, patch: ItemPatch): Promise<string | null> => {
    try {
      await library.update(item.id, patch);
      return null;
    } catch (error) {
      return error instanceof LibraryError && error.code === 'invalid-title'
        ? t('cloud.err.invalidTitle')
        : t('cloud.err.generic');
    }
  };

  const confirmDelete = (item: LibraryItem) => {
    Alert.alert(t('cloud.deleteTitle'), fill(t('cloud.deleteMessage'), { title: item.title }), [
      { text: t('cloud.cancel'), style: 'cancel' },
      {
        text: t('cloud.delete'),
        style: 'destructive',
        onPress: () => {
          library.remove(item.id).catch(() => setMessage(item.kind, t('cloud.err.generic')));
        },
      },
    ]);
  };

  const open = (item: LibraryItem) => {
    router.push(item.kind === 'audio' ? `/audio/${item.id}` : `/pdf/${item.id}`);
  };

  return (
    <Screen>
      <Title>{t('cloud.title')}</Title>
      <MutedText>{t('cloud.localNote')}</MutedText>
      {loadError ? (
        <Text accessibilityLiveRegion="polite" style={[typography.body, { color: colors.danger }]}>
          {t('cloud.loadError')}
        </Text>
      ) : null}

      {sections.map(({ kind, title, add }) => {
        const rows = items.filter((i) => i.kind === kind);
        const message = messages[kind];
        return (
          <Card key={kind} title={t(title as 'cloud.audio')}>
            {kind === 'quran' ? (
              <View style={{ gap: spacing.xs }}>
                <Text style={[typography.caption, { color: colors.textMuted }]}>{t('cloud.fileLanguage')}</Text>
                <Segmented
                  accessibilityLabel={t('cloud.fileLanguage')}
                  options={quranLanguages}
                  value={quranLanguage === 'other' ? 'ps' : quranLanguage}
                  onChange={setQuranLanguage}
                />
              </View>
            ) : null}
            <AppButton
              label={busy === kind ? t('cloud.adding') : t(add as 'cloud.addQuran')}
              accessibilityLabel={t(add as 'cloud.addQuran')}
              disabled={busy !== null}
              onPress={() => void addFiles(kind)}
            />
            {message ? (
              <Text
                accessibilityLiveRegion="polite"
                style={[typography.caption, { color: colors.textMuted }]}
              >
                {message}
              </Text>
            ) : null}
            {rows.length === 0 ? (
              <MutedText>{t('cloud.empty')}</MutedText>
            ) : (
              rows.map((item) => (
                <LibraryRow
                  key={item.id}
                  item={item}
                  onOpen={() => open(item)}
                  onSave={(patch) => saveItem(item, patch)}
                  onDelete={() => confirmDelete(item)}
                />
              ))
            )}
          </Card>
        );
      })}
    </Screen>
  );
}
