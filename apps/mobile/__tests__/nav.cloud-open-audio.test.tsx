import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createLibrary } from '@/lib/library/library';
import { getPhone } from '../test-utils/memoryServices';
import * as audio from '../test-utils/mockAudio';
import { reopen, seedLibrary } from '../test-utils/seed';
import { mountApp, registerCleanup, settle, tabLabel } from '../test-utils/router';

registerCleanup();
beforeEach(async () => {
  await AsyncStorage.clear();
});

const byTitle = async (phone: ReturnType<typeof getPhone>, title: string) =>
  (await reopen(phone)).find((i) => i.title === title);

it('plays a recording in the background, resumes where it stopped, and steps between tracks', async () => {
  const phone = getPhone();
  const [one, two] = await seedLibrary(phone, [
    { kind: 'audio', name: 'One.mp3' },
    { kind: 'audio', name: 'Two.mp3' },
  ]);
  const setup = createLibrary(phone);
  await setup.load();
  await setup.update(two!.id, { reciter: 'Test Reciter' });
  await setup.setProgress(two!.id, { positionSec: 95, durationSec: 600 });

  await mountApp();
  await fireEvent.press(screen.getByLabelText(tabLabel.cloud));
  await settle();
  await waitFor(() => expect(screen.getByText('1:35 of 10:00')).toBeTruthy());
  await fireEvent.press(screen.getByLabelText('Open Two'));

  // The right file is loaded, and background playback and lock-screen controls are switched on.
  await waitFor(() => expect(audio.player.setActiveForLockScreen).toHaveBeenCalled());
  expect(audio.sources.at(-1)).toEqual({ uri: `file:///library/audio/${two!.id}.mp3` });
  expect(audio.setAudioModeAsync).toHaveBeenCalledWith(
    expect.objectContaining({ shouldPlayInBackground: true, playsInSilentMode: true }),
  );
  expect(audio.player.setActiveForLockScreen).toHaveBeenCalledWith(
    true,
    { title: 'Two', artist: 'Test Reciter' },
    { showSeekBackward: true, showSeekForward: true },
  );

  // It picks up at 1:35 instead of starting over.
  await waitFor(() => expect(audio.player.seekTo).toHaveBeenCalledWith(95));
  expect(audio.player.seekTo).toHaveBeenCalledTimes(1);
  expect(audio.player.play).not.toHaveBeenCalled();

  // Play, skip, speed and repeat.
  await fireEvent.press(screen.getByLabelText('Play'));
  expect(audio.player.play).toHaveBeenCalledTimes(1);
  await waitFor(() => expect(screen.getByLabelText('Pause')).toBeTruthy());
  await fireEvent.press(screen.getByLabelText('Forward 15 seconds'));
  expect(audio.player.seekTo).toHaveBeenLastCalledWith(110);
  await fireEvent.press(screen.getByLabelText('Back 15 seconds'));
  expect(audio.player.seekTo).toHaveBeenLastCalledWith(95);
  await fireEvent.press(screen.getByRole('radio', { name: '1.5×' }));
  expect(audio.player.setPlaybackRate).toHaveBeenLastCalledWith(1.5);
  await fireEvent.press(screen.getByLabelText('Repeat: off'));
  expect(audio.player.loop).toBe(true);
  expect(screen.getByLabelText('Repeat: on')).toBeTruthy();

  // The position is saved as it plays.
  await act(async () => audio.setStatus({ currentTime: 130 }));
  await waitFor(async () => expect((await byTitle(phone, 'Two'))?.positionSec).toBe(130));

  // Previous and next follow the list (newest first: Two, One).
  expect(screen.getByLabelText('Previous track').props.accessibilityState.disabled).toBe(true);
  await fireEvent.press(screen.getByLabelText('Next track'));
  await waitFor(() => expect(audio.sources.at(-1)).toEqual({ uri: `file:///library/audio/${one!.id}.mp3` }));
  await waitFor(() => expect(screen.getByText('One')).toBeTruthy());
  // Moving on counts as autoplay for the next track.
  await waitFor(() => expect(audio.player.play.mock.calls.length).toBeGreaterThanOrEqual(2));
  expect(screen.getByLabelText('Next track').props.accessibilityState.disabled).toBe(true);
});
