import { screen } from 'expo-router/testing-library';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { mountApp, registerCleanup } from '../test-utils/router';

registerCleanup();

it('restores a saved language on launch', async () => {
  await AsyncStorage.clear();
  await AsyncStorage.setItem('qc.preferences.v1', JSON.stringify({ themeMode: 'dark', locale: 'ps' }));
  await mountApp();
  expect(screen.getByText('لوستل')).toBeTruthy();
  expect(screen.getByText('زما کلاوډ')).toBeTruthy();
});
