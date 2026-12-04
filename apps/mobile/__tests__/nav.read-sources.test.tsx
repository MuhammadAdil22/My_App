import { act, fireEvent, screen } from 'expo-router/testing-library';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ARABIC_EDITION_ID, getEdition, meta } from '@/lib/quran/data';
import { mountApp, registerCleanup, settle, tabLabel } from '../test-utils/router';

registerCleanup();
beforeEach(async () => {
  await AsyncStorage.clear();
});

const saved = async () => JSON.parse((await AsyncStorage.getItem('qc.quran.v1')) ?? '{}');
const arabic = () => getEdition(ARABIC_EDITION_ID).verses;
const BISMILLAH_LABEL = 'In the name of Allah, the Most Gracious, the Most Merciful';

it('the credits page names every source, version and licence, and the audio provider', async () => {
  await mountApp();
  await fireEvent.press(screen.getByLabelText(tabLabel.read));
  await settle();
  await fireEvent.press(screen.getByLabelText('Sources and credits'));
  await settle();
  expect(screen).toHavePathname('/quran/sources');
  for (const e of meta.editions) {
    expect(screen.getByText(e.label)).toBeTruthy();
    expect(screen.getByText(e.credit)).toBeTruthy();
  }
  expect(screen.getAllByText(/QuranEnc\.com/).length).toBeGreaterThanOrEqual(5);
  expect(screen.getByText(/Tanzil Quran Text/)).toBeTruthy();
  expect(screen.getByText('MP3Quran.net')).toBeTruthy();
  expect(screen.getByText(/records no explicit licence/)).toBeTruthy();
  expect(screen.getByText(/Nothing is written or translated by AI/)).toBeTruthy();
  expect(screen.getByText(new RegExp(meta.sourceRevision.slice(0, 10)))).toBeTruthy();
});
