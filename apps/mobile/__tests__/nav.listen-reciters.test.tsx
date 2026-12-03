import { fireEvent, screen } from 'expo-router/testing-library';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SAUDI_RECITERS } from '@/data/reciters';
import { mountApp, registerCleanup, settle, tabLabel } from '../test-utils/router';

registerCleanup();
beforeEach(async () => {
  await AsyncStorage.clear();
});

it('the Listen tab lists every reciter and says audio is not linked yet', async () => {
  await mountApp();
  fireEvent.press(screen.getByLabelText(tabLabel.listen));
  await settle();
  expect(screen.getByText('Audio is not linked yet.')).toBeTruthy();
  for (const r of SAUDI_RECITERS) {
    expect(screen.getByText(r.nameEn)).toBeTruthy();
    expect(screen.getByText(r.nameAr)).toBeTruthy();
  }
});
