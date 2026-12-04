import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppButton } from '@/components/ui';
import { useI18n } from '@/i18n/I18nProvider';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing, typography } from '@/theme/tokens';

/** Top bar for full-screen pages: a Back button, an optional title, and an optional button on the other side. */
export function ScreenHeader({ title, right }: { title?: string; right?: React.ReactNode }) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.bar,
        { paddingTop: insets.top + spacing.sm, backgroundColor: colors.surface, borderBottomColor: colors.border },
      ]}
    >
      <AppButton label={t('common.back')} variant="outline" onPress={() => router.back()} />
      {title ? (
        <Text
          accessibilityRole="header"
          numberOfLines={1}
          style={[typography.heading, styles.title, { color: colors.text }]}
        >
          {title}
        </Text>
      ) : (
        <View style={styles.title} />
      )}
      <View>{right}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: { flex: 1, textAlign: 'center' },
});
