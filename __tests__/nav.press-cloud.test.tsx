import { fireEvent, screen } from 'expo-router/testing-library';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { mountApp, registerCleanup, settle, tabLabel } from '../test-utils/router';

registerCleanup();
beforeEach(async () => {
  await AsyncStorage.clear();
});

it('pressing the My Cloud tab shows both cloud sections', async () => {
  await mountApp();
  fireEvent.press(screen.getByLabelText(tabLabel.cloud));
  await settle();
  expect(screen.getByText('My Quran Cloud')).toBeTruthy();
  expect(screen.getByText('My Audio')).toBeTruthy();
});
