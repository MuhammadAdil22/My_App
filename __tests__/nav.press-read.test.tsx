import { fireEvent, screen } from 'expo-router/testing-library';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { mountApp, registerCleanup, settle, tabLabel } from '../test-utils/router';

registerCleanup();
beforeEach(async () => {
  await AsyncStorage.clear();
});

it('pressing the Read tab opens the Read screen', async () => {
  await mountApp();
  fireEvent.press(screen.getByLabelText(tabLabel.read));
  await settle();
  expect(screen.getByText('Read the Quran')).toBeTruthy();
});
