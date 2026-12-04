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

it('jumping to a page opens the surah at the ayah where that page begins, and a bad page is refused', async () => {
  await mountApp();
  await fireEvent.press(screen.getByLabelText(tabLabel.read));
  await settle();
  await fireEvent.press(screen.getByRole('radio', { name: 'Page' }));
  const box = screen.getByLabelText('Page number (1 to 604)');

  await fireEvent.changeText(box, '605');
  await fireEvent.press(screen.getByLabelText('Open page 605'));
  expect(screen.getByText('Pages are numbered 1 to 604.')).toBeTruthy();

  await fireEvent.changeText(box, '٤٢'); // Arabic-Indic digits work too
  await fireEvent.press(screen.getByLabelText('Open page ٤٢'));
  await settle();
  const start = meta.pages[41]!;
  expect(screen).toHavePathname('/quran/' + start.sura);
  expect(screen).toHaveSearchParams({ surah: String(start.sura), ayah: String(start.aya) });
});
