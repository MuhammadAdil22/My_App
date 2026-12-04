import { act, fireEvent, screen } from 'expo-router/testing-library';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as audio from '../test-utils/mockAudio';
import { mountApp, registerCleanup, settle, tabLabel } from '../test-utils/router';

registerCleanup();
beforeEach(async () => {
  await AsyncStorage.clear();
});

it('says so when a recording does not load, and clears the message once it does', async () => {
  audio.setStatus({ isLoaded: false, duration: 0 });
  await mountApp();
  await fireEvent.press(screen.getByLabelText(tabLabel.listen));
  await settle();
  await fireEvent.press(screen.getByLabelText('Open Maher Al-Muaiqly'));
  await settle();
  await fireEvent.press(screen.getByLabelText('Play Al-Baqara by Maher Al-Muaiqly'));
  await settle();

  expect(screen.getByText('Loading the recording…')).toBeTruthy();
  expect(screen.queryByText(/Check your internet connection/)).toBeNull();
  expect(audio.player.setActiveForLockScreen).not.toHaveBeenCalled();

  await act(async () => {
    jest.advanceTimersByTime(13_000);
  });
  expect(screen.getByText(/Check your internet connection/)).toBeTruthy();

  await act(async () => audio.setStatus({ isLoaded: true, duration: 600 }));
  expect(screen.queryByText(/Check your internet connection/)).toBeNull();
  expect(screen.queryByText('Loading the recording…')).toBeNull();
});
