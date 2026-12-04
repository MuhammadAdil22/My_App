import { fireEvent, screen } from 'expo-router/testing-library';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { mountApp, registerCleanup, settle, tabLabel } from '../test-utils/router';

registerCleanup();
beforeEach(async () => {
  await AsyncStorage.clear();
});

it('pressing the Listen tab opens the Listen screen', async () => {
  await mountApp();
  fireEvent.press(screen.getByLabelText(tabLabel.listen));
  await settle();
  expect(screen.getAllByText('Listen').length).toBe(2);
});
