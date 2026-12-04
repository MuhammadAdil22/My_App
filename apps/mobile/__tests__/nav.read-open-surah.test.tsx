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

it('opens a surah with the Arabic text and the Pashto translation exactly as stored, and the Bismillah only where it belongs', async () => {
  const ps = getEdition('ps-rwwad').verses;
  await mountApp();
  await fireEvent.press(screen.getByLabelText(tabLabel.read));
  await settle();

  // Al-Faatiha: the Bismillah is ayah 1 and is not repeated as a heading.
  await fireEvent.press(screen.getByLabelText('Open surah 1, Al-Faatiha'));
  await settle();
  expect(screen).toHavePathname('/quran/1');
  expect(screen.getByText('1. Al-Faatiha')).toBeTruthy();
  for (let i = 0; i < 7; i++) {
    expect(screen.getByText(arabic()[0]![i]!)).toBeTruthy();
    expect(screen.getByText(ps[0]![i]!)).toBeTruthy();
    expect(screen.getByLabelText('Ayah ' + (i + 1))).toBeTruthy();
  }
  expect(screen.queryByLabelText(BISMILLAH_LABEL)).toBeNull();
  expect(screen.getAllByText(meta.bismillah)).toHaveLength(1);
  expect(screen.getAllByText('Juz 1 · Page 1')).toHaveLength(7);

  // Al-Baqara: the Bismillah heading, then the real first ayah without it.
  await fireEvent.press(screen.getByLabelText('Back'));
  await settle();
  await fireEvent.press(screen.getByLabelText('Open surah 2, Al-Baqara'));
  await settle();
  expect(screen.getByLabelText(BISMILLAH_LABEL)).toBeTruthy();
  expect(screen.getAllByText(meta.bismillah)).toHaveLength(1);
  expect(screen.getByText(arabic()[1]![0]!.split(' ').slice(4).join(' '))).toBeTruthy();
  expect(screen.getByText(arabic()[1]![1]!)).toBeTruthy();
  expect(screen.getByText(ps[1]![1]!)).toBeTruthy();

  // Surah 9 has no Bismillah at all.
  await fireEvent.press(screen.getByLabelText('Back'));
  await settle();
  await fireEvent.changeText(screen.getByLabelText('Search surah or ayah'), '9');
  await fireEvent.press(screen.getByLabelText('Open surah 9, At-Tawba'));
  await settle();
  expect(screen.queryByLabelText(BISMILLAH_LABEL)).toBeNull();
  expect(screen.getByText(arabic()[8]![0]!)).toBeTruthy();

  // Surah 95 starts with a differently marked Bismillah in the source. It still gets a heading and loses nothing.
  await fireEvent.press(screen.getByLabelText('Back'));
  await settle();
  await fireEvent.changeText(screen.getByLabelText('Search surah or ayah'), '95');
  await fireEvent.press(screen.getByLabelText('Open surah 95, At-Tin'));
  await settle();
  expect(screen.getByLabelText(BISMILLAH_LABEL)).toBeTruthy();
  expect(screen.getByText(arabic()[94]![0]!.split(' ').slice(4).join(' '))).toBeTruthy();

  // The first surah-end button goes on to the next surah.
  expect(screen.getByLabelText('Next surah: Al-Alaq')).toBeTruthy();
});
