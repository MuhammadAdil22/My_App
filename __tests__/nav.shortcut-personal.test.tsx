import { fireEvent, screen } from 'expo-router/testing-library';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { mountApp, registerCleanup, settle } from '../test-utils/router';

registerCleanup();
beforeEach(async () => {
  await AsyncStorage.clear();
});

it('the Personal Library shortcut on Home opens My Cloud', async () => {
  await mountApp();
  fireEvent.press(screen.getByText('Personal Library'));
  await settle();
  expect(screen.getByText('My Quran Cloud')).toBeTruthy();
});
