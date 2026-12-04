import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as audio from '../test-utils/mockAudio';
import { mountApp, registerCleanup, settle, tabLabel } from '../test-utils/router';

registerCleanup();
beforeEach(async () => {
  await AsyncStorage.clear();
});

const saved = async () => JSON.parse((await AsyncStorage.getItem('qc.quran.v1')) ?? '{}');

it('plays a surah from the reciter, streams the exact file, resumes, steps to the next surah, and offers to continue', async () => {
  await mountApp();
  await fireEvent.press(screen.getByLabelText(tabLabel.listen));
  await settle();
  await fireEvent.press(screen.getByLabelText('Open Saud Al-Shuraim'));
  await settle();
  await fireEvent.press(screen.getByLabelText('Play Al-Faatiha by Saud Al-Shuraim'));
  await settle();

  // The right recording is streamed, and background playback and lock-screen controls are switched on.
  expect(audio.sources.at(-1)).toEqual({ uri: 'https://server7.mp3quran.net/shur/001.mp3' });
  expect(audio.setAudioModeAsync).toHaveBeenCalledWith(
    expect.objectContaining({ shouldPlayInBackground: true, playsInSilentMode: true }),
  );
  await waitFor(() =>
    expect(audio.player.setActiveForLockScreen).toHaveBeenCalledWith(
      true,
      { title: '1. Al-Faatiha', artist: 'Saud Al-Shuraim', albumTitle: 'QURAN CLOUD' },
      { showSeekBackward: true, showSeekForward: true },
    ),
  );
  expect(screen.getByText('1. Al-Faatiha')).toBeTruthy();
  expect(screen.getByText('Streams from MP3Quran.net. Needs an internet connection.')).toBeTruthy();
  expect(screen.queryByText('Loading the recording…')).toBeNull();

  // Play, skip and speed.
  await fireEvent.press(screen.getByLabelText('Play'));
  expect(audio.player.play).toHaveBeenCalledTimes(1);
  await fireEvent.press(screen.getByLabelText('Forward 15 seconds'));
  expect(audio.player.seekTo).toHaveBeenLastCalledWith(15);
  await fireEvent.press(screen.getByRole('radio', { name: '1.25×' }));
  expect(audio.player.setPlaybackRate).toHaveBeenLastCalledWith(1.25);

  // The place is saved as it plays, together with what was listened to last.
  await act(async () => audio.setStatus({ currentTime: 130 }));
  await settle();
  expect((await saved()).listenPositions).toEqual({ 'saud-al-shuraim:1': 130 });
  expect((await saved()).lastListened).toEqual(expect.objectContaining({ reciter: 'saud-al-shuraim', surah: 1 }));

  // Previous is disabled on the first surah. Next goes to surah 2 and keeps playing.
  expect(screen.getByLabelText('Previous surah').props.accessibilityState.disabled).toBe(true);
  audio.player.play.mockClear();
  await fireEvent.press(screen.getByLabelText('Next surah'));
  await waitFor(() => expect(audio.sources.at(-1)).toEqual({ uri: 'https://server7.mp3quran.net/shur/002.mp3' }));
  await waitFor(() => expect(screen.getByText('2. Al-Baqara')).toBeTruthy());
  await waitFor(() => expect(audio.player.play).toHaveBeenCalled());

  // Home offers to continue with the last recording.
  await settle();
  await fireEvent.press(screen.getByLabelText('Back'));
  await settle();
  await fireEvent.press(screen.getByLabelText('Back'));
  await settle();
  await fireEvent.press(screen.getByLabelText(tabLabel.home));
  await settle();
  expect(screen.getByLabelText('Continue listening: Al-Baqara, Saud Al-Shuraim')).toBeTruthy();
});
