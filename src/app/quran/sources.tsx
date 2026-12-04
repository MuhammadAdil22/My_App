import React from 'react';
import { Text, View } from 'react-native';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Card, MutedText, Screen, Title } from '@/components/ui';
import { useI18n } from '@/i18n/I18nProvider';
import { fill } from '@/i18n/format';
import { AUDIO_PROVIDER } from '@/lib/quran/audio';
import { meta } from '@/lib/quran/data';
import { useTheme } from '@/theme/ThemeProvider';
import { typography } from '@/theme/tokens';

/** Where every piece of Quran text, translation and audio comes from, with the licence terms. */
export default function SourcesScreen() {
  const { t } = useI18n();
  const { colors } = useTheme();
  const arabic = meta.editions.filter((e) => e.kind === 'arabic');
  const translations = meta.editions.filter((e) => e.kind === 'translation');

  const edition = (e: (typeof meta.editions)[number]) => (
    <View key={e.id} style={{ gap: 4, marginBottom: 12 }}>
      <Text style={[typography.body, { color: colors.text, fontWeight: '600' }]}>{e.label}</Text>
      <Text selectable style={[typography.caption, { color: colors.textMuted }]}>{e.credit}</Text>
      {e.version ? <Text style={[typography.caption, { color: colors.textMuted }]}>{fill(t('reader.version'), { v: e.version })}</Text> : null}
      <Text selectable style={[typography.caption, { color: colors.textMuted }]}>{fill(t('sources.licence'), { url: e.licenseUrl })}</Text>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader />
      <Screen>
        <Title>{t('sources.title')}</Title>
        <MutedText>{t('sources.intro')}</MutedText>
        <Card title={t('sources.arabic')}>{arabic.map(edition)}</Card>
        <Card title={t('sources.translations')}>{translations.map(edition)}</Card>
        <Card title={t('sources.recitations')}>
          <Text style={[typography.body, { color: colors.text, fontWeight: '600' }]}>{AUDIO_PROVIDER.name}</Text>
          <Text selectable style={[typography.caption, { color: colors.textMuted }]}>{AUDIO_PROVIDER.url}</Text>
          <Text style={[typography.caption, { color: colors.textMuted }]}>{AUDIO_PROVIDER.licenseNote}</Text>
        </Card>
        <Card title={t('sources.data')}>
          <Text selectable style={[typography.caption, { color: colors.textMuted }]}>
            {fill(t('sources.dataLine'), { source: meta.source, rev: meta.sourceRevision.slice(0, 10) })}
          </Text>
          <Text style={[typography.caption, { color: colors.textMuted }]}>{t('sources.bismillahNote')}</Text>
        </Card>
      </Screen>
    </View>
  );
}
