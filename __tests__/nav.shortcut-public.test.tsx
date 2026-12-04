import { fireEvent, screen } from 'expo-router/testing-library';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { mountApp, registerCleanup, settle } from '../test-utils/router';

registerCleanup();
beforeEach(async () => {
  await AsyncStorage.clear();
});

it('the Public Library shortcut on Home opens Read', async () => {
  await mountApp();
  fireEvent.press(screen.getByText('Public Library'));
  await settle();
  expect(screen.getByText('Read the Quran')).toBeTruthy();
});
