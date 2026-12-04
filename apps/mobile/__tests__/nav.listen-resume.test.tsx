import { fireEvent, screen, waitFor } from 'expo-router/testing-library';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as audio from '../test-utils/mockAudio';
import { mountApp, registerCleanup, settle, tabLabel } from '../test-utils/router';

registerCleanup();
beforeEach(async () => {
  await AsyncStorage.clear();
});

it('a saved place is picked up again when the surah is reopened', async () => {
  await AsyncStorage.setItem('qc.quran.v1', JSON.stringify({ listenPositions: { 'ali-jaber:18': 95 } }));
  await mountApp();
  await fireEvent.press(screen.getByLabelText(tabLabel.listen));
  await settle();
  await fireEvent.press(screen.getByLabelText('Open Ali Jaber'));
  await settle();
  expect(screen.getByText('Stopped at 1:35')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Play Al-Kahf by Ali Jaber'));
  await settle();
  await waitFor(() => expect(audio.player.seekTo).toHaveBeenCalledWith(95));
  expect(audio.sources.at(-1)).toEqual({ uri: 'https://server11.mp3quran.net/a_jbr/018.mp3' });
});
