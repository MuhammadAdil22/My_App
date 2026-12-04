import { router } from 'expo-router';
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

it('a surah, reciter or recording that does not exist shows a plain message instead of crashing', async () => {
  await mountApp();
  await act(async () => router.push('/quran/200'));
  await settle();
  expect(screen.getByText('This surah does not exist.')).toBeTruthy();
  await act(async () => router.push('/reciter/nobody'));
  await settle();
  expect(screen.getByText('This reciter or surah does not exist.')).toBeTruthy();
  await act(async () => router.push('/play/saud-al-shuraim/500'));
  await settle();
  expect(screen.getByText('This reciter or surah does not exist.')).toBeTruthy();
});
