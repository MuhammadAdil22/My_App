import React, { useState } from 'react';
import { type LayoutChangeEvent, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeProvider';
import { minTouchTarget, radius } from '@/theme/tokens';

export const SKIP_SECONDS = 15;

/** Progress bar that can be tapped to jump, and adjusted with accessibility actions. */
export function SeekBar({
  position,
  duration,
  label,
  onSeek,
}: {
  position: number;
  duration: number;
  label: string;
  onSeek: (seconds: number) => void;
}) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const fraction = duration > 0 ? Math.min(1, Math.max(0, position / duration)) : 0;
  return (
    <Pressable
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: Math.floor(duration), now: Math.floor(position) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => {
        const step = e.nativeEvent.actionName === 'increment' ? SKIP_SECONDS : -SKIP_SECONDS;
        onSeek(Math.min(Math.max(0, position + step), duration));
      }}
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
      onPress={(e) => {
        if (width > 0 && duration > 0) onSeek((e.nativeEvent.locationX / width) * duration);
      }}
      style={styles.seekTouch}
    >
      <View style={[styles.seekTrack, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
        <View style={[styles.seekFill, { width: `${fraction * 100}%`, backgroundColor: colors.primary }]} />
      </View>
    </Pressable>
  );
}

export function RoundButton({
  icon,
  label,
  onPress,
  big = false,
  disabled = false,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  onPress: () => void;
  big?: boolean;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  const size = big ? 72 : minTouchTarget + 4;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.round,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: big ? colors.primary : colors.surfaceAlt,
          opacity: disabled ? 0.4 : 1,
        },
      ]}
    >
      <Ionicons name={icon} size={big ? 34 : 24} color={big ? colors.onPrimary : colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  seekTouch: { minHeight: minTouchTarget, justifyContent: 'center' },
  seekTrack: { height: 10, borderRadius: radius.pill, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  seekFill: { height: '100%' },
  round: { alignItems: 'center', justifyContent: 'center' },
});
