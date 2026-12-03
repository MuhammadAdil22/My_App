import React from 'react';
import { Card, MutedText, Screen, Title } from '@/components/ui';
import { useI18n } from '@/i18n/I18nProvider';

// Phase 3 replaces this with the Quran reader backed by verified datasets.
export default function ReadScreen() {
  const { t } = useI18n();
  return (
    <Screen>
      <Title>{t('read.title')}</Title>
      <Card>
        <MutedText>{t('status.notBuilt')}</MutedText>
      </Card>
    </Screen>
  );
}
