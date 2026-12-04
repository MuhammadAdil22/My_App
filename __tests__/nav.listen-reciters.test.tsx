import { fireEvent, screen } from 'expo-router/testing-library';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SAUDI_RECITERS } from '@/data/reciters';
import { mountApp, registerCleanup, settle, tabLabel } from '../test-utils/router';

registerCleanup();
beforeEach(async () => {
  await AsyncStorage.clear();
});

it('the Listen tab lists every reciter, and a reciter opens the list of all 114 surahs', async () => {
  await mountApp();
  await fireEvent.press(screen.getByLabelText(tabLabel.listen));
  await settle();
  expect(screen.getAllByText(/streams from MP3Quran\.net/i).length).toBeGreaterThan(0);
  for (const r of SAUDI_RECITERS) {
    expect(screen.getByText(r.nameEn)).toBeTruthy();
    expect(screen.getByText(r.nameAr)).toBeTruthy();
    expect(screen.getByLabelText(`Open ${r.nameEn}`)).toBeTruthy();
  }

  await fireEvent.press(screen.getByLabelText('Open Saud Al-Shuraim'));
  await settle();
  expect(screen.getAllByText('Saud Al-Shuraim').length).toBeGreaterThan(0);
  expect(screen.getByText("Recitation: Rewayat Hafs A'n Assem - Murattal")).toBeTruthy();
  expect(screen.getByLabelText('Play Al-Faatiha by Saud Al-Shuraim')).toBeTruthy();
  expect(screen.getByLabelText('Play Al-Baqara by Saud Al-Shuraim')).toBeTruthy();
});
