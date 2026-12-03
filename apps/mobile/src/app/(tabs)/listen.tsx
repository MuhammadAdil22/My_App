import React from 'react';
import { Text, View } from 'react-native';
import { Card, MutedText, Screen, Title } from '@/components/ui';
import { SAUDI_RECITERS } from '@/data/reciters';
import { useI18n } from '@/i18n/I18nProvider';
import { useTheme } from '@/theme/ThemeProvider';
import { minTouchTarget, spacing, typography } from '@/theme/tokens';

// Phase 4 adds the audio player. Until recordings from a verified, licensed
// source are linked, the catalog lists reciters and says so plainly.
export default function ListenScreen() {
  const { t } = useI18n();
  const { colors } = useTheme();
  return (
    <Screen>
      <Title>{t('listen.title')}</Title>
      <Card title={t('listen.reciters')}>
        <MutedText>{t('listen.audioNotLinked')}</MutedText>
        <View style={{ marginTop: spacing.sm }}>
          {SAUDI_RECITERS.map((r) => (
            <View
              key={r.id}
              accessible
              accessibilityLabel={`${r.nameEn}, ${r.nameAr}`}
              style={{
                minHeight: minTouchTarget,
                justifyContent: 'center',
                paddingVertical: spacing.sm,
                borderTopWidth: 1,
                borderTopColor: colors.border,
              }}
            >
              <Text style={[typography.body, { color: colors.text }]}>{r.nameEn}</Text>
              <Text style={[typography.caption, { color: colors.textMuted }]}>{r.nameAr}</Text>
            </View>
          ))}
        </View>
      </Card>
    </Screen>
  );
}
