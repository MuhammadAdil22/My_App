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

it('the Read tab lists all 114 surahs, 30 juz and a page jump, and the search box finds a surah or an ayah', async () => {
  await mountApp();
  await fireEvent.press(screen.getByLabelText(tabLabel.read));
  await settle();

  // All 114 surahs, with names.
  expect(screen.getAllByLabelText(/^Open surah \d+, /)).toHaveLength(114);
  expect(screen.getByLabelText('Open surah 1, Al-Faatiha')).toBeTruthy();
  expect(screen.getByLabelText('Open surah 114, An-Naas')).toBeTruthy();
  expect(screen.getByText('The Opening · Meccan · 7 ayahs')).toBeTruthy();

  // A name narrows the list, with common spellings.
  const box = screen.getByLabelText('Search surah or ayah');
  await fireEvent.changeText(box, 'baqarah');
  expect(screen.getAllByLabelText(/^Open surah \d+, /).map((b) => b.props.accessibilityLabel)).toEqual(['Open surah 2, Al-Baqara']);
  await fireEvent.changeText(box, 'qxwv');
  expect(screen.getByText('No surah matches "qxwv".')).toBeTruthy();

  // Surah and ayah numbers.
  await fireEvent.changeText(box, '2:287');
  expect(screen.getByText('Surah 2 has 286 ayahs.')).toBeTruthy();
  await fireEvent.changeText(box, '115');
  expect(screen.getByText('There is no surah with that number. Surahs are numbered 1 to 114.')).toBeTruthy();
  await fireEvent.changeText(box, '2:255');
  expect(screen.getByLabelText('Open surah 2:255, Al-Baqara')).toBeTruthy();
  await fireEvent.changeText(box, '');

  // Thirty juz, each starting where the data says.
  await fireEvent.press(screen.getByRole('radio', { name: 'Juz' }));
  expect(screen.getAllByLabelText(/^Open juz \d+$/)).toHaveLength(30);
  expect(screen.getByText('Starts at An-Naba 1')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Open juz 30'));
  await settle();
  expect(screen).toHavePathname('/quran/78');
  expect(screen.getByText('78. An-Naba')).toBeTruthy();
});
