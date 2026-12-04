import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { router, useLocalSearchParams } from 'expo-router';
import { RoundButton, SKIP_SECONDS, SeekBar } from '@/components/PlayerControls';
import { ScreenHeader } from '@/components/ScreenHeader';
import { AppButton, Segmented } from '@/components/ui';
import { useI18n } from '@/i18n/I18nProvider';
import { fill } from '@/i18n/format';
import { useBackgroundAudio } from '@/lib/audio/background';
import { formatTime } from '@/lib/library/validation';
import { AUDIO_PROVIDER, getReciter, surahAudioUrl, type ReciterWithAudio } from '@/lib/quran/audio';
import { getChapter } from '@/lib/quran/data';
import { useQuran } from '@/lib/quran/QuranProvider';
import { listenKey } from '@/lib/quran/userState';
import type { Chapter } from '@/lib/quran/types';
import { fontFamily } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing, typography } from '@/theme/tokens';

const SAVE_EVERY_SECONDS = 5;
/** After this long without the recording loading, the screen says so. */
const SLOW_AFTER_MS = 12_000;
const SPEEDS = ['0.75', '1', '1.25', '1.5'] as const;
type Speed = (typeof SPEEDS)[number];
const speedOptions = SPEEDS.map((s) => ({ value: s, label: `${s}×` }));

export default function PlayRoute() {
  const { slug, surah, autoplay } = useLocalSearchParams<{ slug: string; surah: string; autoplay?: string }>();
  const { t } = useI18n();
  const { colors } = useTheme();
  const reciter = getReciter(slug);
  const chapter = getChapter(Number(surah));
  if (!reciter || !chapter) {
    return (
      <View style={[styles.fill, { backgroundColor: colors.background }]}>
        <ScreenHeader />
        <View style={styles.centered}>
          <Text accessibilityLiveRegion="polite" style={[typography.body, { color: colors.text }]}>
            {t('listen.noReciterOrSurah')}
          </Text>
        </View>
      </View>
    );
  }
  // A new surah gets a fresh player.
  return <Player key={`${reciter.id}:${chapter.id}`} reciter={reciter} chapter={chapter} autoplay={autoplay === '1'} />;
}

/** Streams one surah from MP3Quran.net: background playback, lock-screen controls, and resume where you stopped. */
function Player({ reciter, chapter, autoplay }: { reciter: ReciterWithAudio; chapter: Chapter; autoplay: boolean }) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const { state, dispatch, ready } = useQuran();
  const url = surahAudioUrl(reciter, chapter.id);
  const source = useMemo(() => ({ uri: url }), [url]);
  const player = useAudioPlayer(source, { updateInterval: 1000 });
  const status = useAudioPlayerStatus(player);
  const [loop, setLoop] = useState(false);
  const [slow, setSlow] = useState(false);
  const key = listenKey(reciter.id, chapter.id);
  const next = getChapter(chapter.id + 1);
  const prev = getChapter(chapter.id - 1);

  useBackgroundAudio();

  // Remember what was listened to last, for "Continue listening" on Home and Listen.
  useEffect(() => {
    if (ready) dispatch({ type: 'setLastListened', reciter: reciter.id, surah: chapter.id, at: Date.now() });
  }, [ready, dispatch, reciter.id, chapter.id]);

  // Say so when the recording does not start loading (no internet, or the file is unavailable).
  useEffect(() => {
    if (status.isLoaded) {
      setSlow(false);
      return;
    }
    const id = setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => clearTimeout(id);
  }, [status.isLoaded]);

  // Lock screen and notification controls.
  useEffect(() => {
    if (!status.isLoaded) return;
    try {
      player.setActiveForLockScreen(
        true,
        { title: `${chapter.id}. ${chapter.transliteration}`, artist: reciter.nameEn, albumTitle: 'QURAN CLOUD' },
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
  }, [player, status.isLoaded, chapter.id, chapter.transliteration, reciter.nameEn]);

  // Pick up where it was left off, once the recording and the saved state are ready.
  const resumed = useRef(false);
  useEffect(() => {
    if (!status.isLoaded || !ready || resumed.current) return;
    resumed.current = true;
    const saved = state.listenPositions[key] ?? 0;
    if (saved > 2 && (status.duration <= 0 || saved < status.duration - 3)) void player.seekTo(saved);
    if (autoplay) player.play();
  }, [status.isLoaded, status.duration, ready, state.listenPositions, key, player, autoplay]);

  // Save the position every few seconds, when paused, and when leaving.
  const latest = useRef({ time: 0, duration: 0, loaded: false });
  useEffect(() => {
    latest.current = { time: status.currentTime, duration: status.duration, loaded: status.isLoaded };
  });
  const saveNow = React.useCallback(() => {
    const { time, duration, loaded } = latest.current;
    if (!loaded || !resumed.current) return;
    const finished = duration > 0 && time >= duration - 1;
    dispatch({ type: 'setListenPosition', reciter: reciter.id, surah: chapter.id, seconds: finished ? 0 : Math.floor(time) });
  }, [dispatch, reciter.id, chapter.id]);

  const tick = Math.floor(status.currentTime / SAVE_EVERY_SECONDS);
  useEffect(() => {
    if (status.playing && tick > 0) saveNow();
  }, [tick, status.playing, saveNow]);
  useEffect(() => {
    if (!status.playing) saveNow();
  }, [status.playing, saveNow]);
  useEffect(() => () => saveNow(), [saveNow]);

  // When a surah ends, start it over for next time, then move on to the next surah.
  useEffect(() => {
    if (!status.didJustFinish) return;
    dispatch({ type: 'setListenPosition', reciter: reciter.id, surah: chapter.id, seconds: 0 });
    if (!loop && next) router.replace(`/play/${reciter.id}/${next.id}?autoplay=1`);
  }, [status.didJustFinish, dispatch, reciter.id, chapter.id, loop, next]);

  const seekBy = (seconds: number) => {
    const target = status.currentTime + seconds;
    const upper = status.duration > 0 ? status.duration : target;
    void player.seekTo(Math.min(Math.max(0, target), upper));
  };
  const toggleLoop = () => {
    player.loop = !loop;
    setLoop(!loop);
  };
  const go = (target: Chapter | undefined) => {
    if (target) router.replace(`/play/${reciter.id}/${target.id}?autoplay=1`);
  };

  const speed = String(status.playbackRate || 1) as Speed;
  const message = !status.isLoaded ? (slow ? t('listen.slow') : t('listen.loading')) : status.isBuffering && !status.playing ? t('listen.buffering') : null;

  return (
    <View style={[styles.fill, { backgroundColor: colors.background }]}>
      <ScreenHeader />
      <View style={styles.body}>
        <View style={styles.info}>
          <Text style={{ color: colors.text, fontFamily: fontFamily.quran, fontSize: 44, lineHeight: 80, textAlign: 'center' }}>{chapter.arabic}</Text>
          <Text accessibilityRole="header" style={[typography.title, { color: colors.text, textAlign: 'center' }]}>
            {`${chapter.id}. ${chapter.transliteration}`}
          </Text>
          <Text style={[typography.body, { color: colors.textMuted, textAlign: 'center' }]}>{reciter.nameEn}</Text>
          <Text style={[typography.caption, { color: colors.textMuted, textAlign: 'center' }]}>
            {fill(t('listen.sourceNote'), { provider: AUDIO_PROVIDER.name })}
          </Text>
          {message ? (
            <Text accessibilityLiveRegion="polite" style={[typography.body, { color: slow && !status.isLoaded ? colors.danger : colors.textMuted, textAlign: 'center' }]}>
              {message}
            </Text>
          ) : null}
        </View>

        <View style={styles.seek}>
          <SeekBar position={status.currentTime} duration={status.duration} label={t('audio.seekbar')} onSeek={(s) => void player.seekTo(s)} />
          <View style={styles.times}>
            <Text style={[typography.caption, { color: colors.textMuted }]}>{formatTime(status.currentTime)}</Text>
            <Text style={[typography.caption, { color: colors.textMuted }]}>{formatTime(status.duration)}</Text>
          </View>
        </View>

        <View style={styles.transport}>
          <RoundButton icon="play-skip-back" label={t('listen.prevSurah')} disabled={!prev} onPress={() => go(prev)} />
          <RoundButton icon="play-back" label={t('audio.back15')} onPress={() => seekBy(-SKIP_SECONDS)} />
          <RoundButton
            big
            icon={status.playing ? 'pause' : 'play'}
            label={status.playing ? t('audio.pause') : t('audio.play')}
            onPress={() => (status.playing ? player.pause() : player.play())}
          />
          <RoundButton icon="play-forward" label={t('audio.forward15')} onPress={() => seekBy(SKIP_SECONDS)} />
          <RoundButton icon="play-skip-forward" label={t('listen.nextSurah')} disabled={!next} onPress={() => go(next)} />
        </View>

        <View style={styles.options}>
          <Segmented accessibilityLabel={t('audio.speed')} options={speedOptions} value={speed} onChange={(v) => player.setPlaybackRate(Number(v))} />
          <AppButton label={loop ? t('audio.repeatOn') : t('audio.repeatOff')} variant={loop ? 'primary' : 'outline'} onPress={toggleLoop} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  body: { flex: 1, paddingHorizontal: spacing.lg, paddingBottom: spacing.xl, justifyContent: 'space-around' },
  info: { gap: spacing.xs, alignItems: 'center' },
  seek: { gap: spacing.xs },
  times: { flexDirection: 'row', justifyContent: 'space-between' },
  transport: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  options: { gap: spacing.md },
});
