import { fireEvent, screen } from 'expo-router/testing-library';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { mountApp, registerCleanup, settle, tabLabel } from '../test-utils/router';

registerCleanup();
beforeEach(async () => {
  await AsyncStorage.clear();
});

it('pressing the Profile tab shows appearance and language settings', async () => {
  await mountApp();
  fireEvent.press(screen.getByLabelText(tabLabel.profile));
  await settle();
  expect(screen.getByText('Appearance')).toBeTruthy();
  expect(screen.getByText('Language')).toBeTruthy();
});
