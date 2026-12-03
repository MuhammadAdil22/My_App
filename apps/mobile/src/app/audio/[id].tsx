import React, { useEffect, useMemo, useRef, useState } from 'react';
import { type LayoutChangeEvent, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  requestNotificationPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
} from 'expo-audio';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppButton, Segmented } from '@/components/ui';
import { useI18n } from '@/i18n/I18nProvider';
import { useLibrary } from '@/lib/library/LibraryProvider';
import { formatTime } from '@/lib/library/validation';
import { useTheme } from '@/theme/ThemeProvider';
import { minTouchTarget, radius, spacing, typography } from '@/theme/tokens';

const SKIP_SECONDS = 15;
const SAVE_EVERY_SECONDS = 5;
const SPEEDS = ['0.75', '1', '1.25', '1.5'] as const;
type Speed = (typeof SPEEDS)[number];
const speedOptions = SPEEDS.map((s) => ({ value: s, label: `${s}×` }));

function SeekBar({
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

function RoundButton({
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

/** Plays one of your own MP3 files, in the background too, and remembers where you stopped. */
export default function AudioScreen() {
  const { id, autoplay } = useLocalSearchParams<{ id: string; autoplay?: string }>();
  const { t } = useI18n();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { library, ready } = useLibrary();
  const item = ready ? library.get(String(id)) : undefined;
  const { prev, next } = item ? library.neighbors(item.id) : {};

  const uri = item ? library.fileUri(item) : null;
  const source = useMemo(() => (uri ? { uri } : null), [uri]);
  const player = useAudioPlayer(source, { updateInterval: 1000 });
  const status = useAudioPlayerStatus(player);
  const [loop, setLoop] = useState(false);

  // Keep playing with the screen off or the app in the background.
  useEffect(() => {
    void (async () => {
      try {
        await setAudioModeAsync({
          playsInSilentMode: true,
          shouldPlayInBackground: true,
          interruptionMode: 'doNotMix',
        });
      } catch {
        // Playback still works in the foreground.
      }
      try {
        // Android 13 and newer needs this permission to show the playback notification.
        if (Platform.OS === 'android') await requestNotificationPermissionsAsync();
      } catch {
        // Denied or unavailable: playback works, the notification may be hidden.
      }
    })();
  }, []);

  // Lock screen and notification controls. Android also stops background audio after about three minutes without them.
  const title = item?.title;
  const reciter = item?.reciter;
  useEffect(() => {
    if (!status.isLoaded || !title) return;
    try {
      player.setActiveForLockScreen(
        true,
        { title, artist: reciter ?? 'QURAN CLOUD' },
        { showSeekBackward: true, showSeekForward: true },
      );
    } catch {
      // The player is already gone.
    }
    return () => {
      try {
        player.clearLockScreenControls();
      } catch {
        // The player is already gone.
      }
    };
  }, [player, status.isLoaded, title, reciter]);

  // Pick up where it was left off, once the file is ready.
  const resumed = useRef(false);
  useEffect(() => {
    if (!status.isLoaded || resumed.current || !item) return;
    resumed.current = true;
    const saved = item.positionSec ?? 0;
    const length = status.duration;
    if (saved > 2 && (length <= 0 || saved < length - 3)) void player.seekTo(saved);
    if (length > 0) void library.setProgress(item.id, { durationSec: length });
    if (autoplay === '1') player.play();
  }, [status.isLoaded, status.duration, item, library, player, autoplay]);

  // Save the position every few seconds, when paused, and when leaving.
  const latest = useRef({ time: 0, duration: 0, loaded: false });
  useEffect(() => {
    latest.current = { time: status.currentTime, duration: status.duration, loaded: status.isLoaded };
  });
  const itemId = item?.id;
  const saveNow = React.useCallback(() => {
    const { time, duration, loaded } = latest.current;
    if (itemId && loaded && resumed.current) {
      // A track that played to the end starts from the beginning next time.
      const finished = duration > 0 && time >= duration - 1;
      void library.setProgress(itemId, {
        positionSec: finished ? 0 : time,
        durationSec: duration > 0 ? duration : undefined,
      });
    }
  }, [library, itemId]);

  const tick = Math.floor(status.currentTime / SAVE_EVERY_SECONDS);
  useEffect(() => {
    if (status.playing && tick > 0) saveNow();
  }, [tick, status.playing, saveNow]);
  useEffect(() => {
    if (!status.playing) saveNow();
  }, [status.playing, saveNow]);
  useEffect(() => () => saveNow(), [saveNow]);

  // When a track ends: start it over for next time, then move on to the next one if there is one.
  useEffect(() => {
    if (!status.didJustFinish || !itemId) return;
    void library.setProgress(itemId, { positionSec: 0 });
    if (!loop && next) router.replace(`/audio/${next.id}?autoplay=1`);
  }, [status.didJustFinish, itemId, library, loop, next]);

  const seekBy = (seconds: number) => {
    const target = status.currentTime + seconds;
    const upper = status.duration > 0 ? status.duration : target;
    void player.seekTo(Math.min(Math.max(0, target), upper));
  };

  const toggleLoop = () => {
    player.loop = !loop;
    setLoop(!loop);
  };

  const go = (target: { id: string } | undefined) => {
    if (target) router.replace(`/audio/${target.id}?autoplay=1`);
  };

  const header = (
    <View style={[styles.header, { paddingTop: insets.top + spacing.sm, backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
      <AppButton label={t('common.back')} variant="outline" onPress={() => router.back()} />
    </View>
  );

  if (!item) {
    return (
      <View style={[styles.fill, { backgroundColor: colors.background }]}>
        {header}
        <View style={styles.centered}>
          <Text accessibilityLiveRegion="polite" style={[typography.body, { color: colors.text }]}>
            {t('common.notFound')}
          </Text>
        </View>
      </View>
    );
  }

  const speed = String(status.playbackRate || 1) as Speed;

  return (
    <View style={[styles.fill, { backgroundColor: colors.background }]}>
      {header}
      <View style={[styles.body, { paddingBottom: insets.bottom + spacing.xl }]}>
        <View style={styles.info}>
          <Text accessibilityRole="header" style={[typography.title, { color: colors.text, textAlign: 'center' }]}>
            {item.title}
          </Text>
          {item.reciter ? (
            <Text style={[typography.body, { color: colors.textMuted, textAlign: 'center' }]}>{item.reciter}</Text>
          ) : null}
        </View>

        <View style={styles.seek}>
          <SeekBar
            position={status.currentTime}
            duration={status.duration}
            label={t('audio.seekbar')}
            onSeek={(s) => void player.seekTo(s)}
          />
          <View style={styles.times}>
            <Text style={[typography.caption, { color: colors.textMuted }]}>{formatTime(status.currentTime)}</Text>
            <Text style={[typography.caption, { color: colors.textMuted }]}>{formatTime(status.duration)}</Text>
          </View>
        </View>

        <View style={styles.transport}>
          <RoundButton icon="play-skip-back" label={t('audio.prev')} disabled={!prev} onPress={() => go(prev)} />
          <RoundButton icon="play-back" label={t('audio.back15')} onPress={() => seekBy(-SKIP_SECONDS)} />
          <RoundButton
            big
            icon={status.playing ? 'pause' : 'play'}
            label={status.playing ? t('audio.pause') : t('audio.play')}
            onPress={() => (status.playing ? player.pause() : player.play())}
          />
          <RoundButton icon="play-forward" label={t('audio.forward15')} onPress={() => seekBy(SKIP_SECONDS)} />
          <RoundButton icon="play-skip-forward" label={t('audio.next')} disabled={!next} onPress={() => go(next)} />
        </View>

        <View style={styles.options}>
          <Segmented
            accessibilityLabel={t('audio.speed')}
            options={speedOptions}
            value={speed}
            onChange={(v) => player.setPlaybackRate(Number(v))}
          />
          <AppButton
            label={loop ? t('audio.repeatOn') : t('audio.repeatOff')}
            variant={loop ? 'primary' : 'outline'}
            onPress={toggleLoop}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  body: { flex: 1, paddingHorizontal: spacing.lg, justifyContent: 'space-around' },
  info: { gap: spacing.sm, alignItems: 'center' },
  seek: { gap: spacing.xs },
  seekTouch: { minHeight: minTouchTarget, justifyContent: 'center' },
  seekTrack: { height: 10, borderRadius: radius.pill, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  seekFill: { height: '100%' },
  times: { flexDirection: 'row', justifyContent: 'space-between' },
  transport: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  round: { alignItems: 'center', justifyContent: 'center' },
  options: { gap: spacing.md },
});
