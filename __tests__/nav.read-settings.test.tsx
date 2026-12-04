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

it('switches translation, shows footnotes, resizes the text, and names the source and version', async () => {
  const en = getEdition('en-saheeh');
  const ur = getEdition('ur-junagarhi');
  await mountApp();
  await fireEvent.press(screen.getByLabelText(tabLabel.read));
  await settle();
  await fireEvent.press(screen.getByLabelText('Open surah 1, Al-Faatiha'));
  await settle();

  // Pashto Rowwad is the starting translation, and the panel says where it comes from.
  await fireEvent.press(screen.getByLabelText('Display settings'));
  expect(screen.getByRole('radio', { name: 'Pashto – Rowwad Translation Center' }).props.accessibilityState.selected).toBe(true);
  expect(screen.getByText('Arabic text: Arabic – Tanzil Uthmani')).toBeTruthy();
  expect(screen.getByText(/Translation: Pashto – Rowwad Translation Center · Version 1\.0\.1/)).toBeTruthy();

  // Urdu (Junagarhi), with its footnote for ayah 1.
  await fireEvent.press(screen.getByRole('radio', { name: 'Urdu – Muhammad Junagarhi' }));
  expect(screen.getByText(ur.verses[0]![1]!)).toBeTruthy();
  expect(screen.getByText(/Version 1\.1\.3/)).toBeTruthy();
  expect(screen.queryByText(getEdition('ps-rwwad').verses[0]![1]!)).toBeNull();
  expect(screen.queryByText(ur.notes!['1:1']!)).toBeNull();
  await fireEvent.press(screen.getByLabelText('Show footnote of ayah 1'));
  expect(screen.getByText(ur.notes!['1:1']!)).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Hide footnote of ayah 1'));
  expect(screen.queryByText(ur.notes!['1:1']!)).toBeNull();

  // English (Saheeh International).
  await fireEvent.press(screen.getByRole('radio', { name: 'English – Saheeh International (Noor International Center)' }));
  expect(screen.getByText(en.verses[0]![2]!)).toBeTruthy();
  expect(en.notes!['1:2']).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Show footnote of ayah 2'));
  expect(screen.getByText(en.notes!['1:2']!)).toBeTruthy();

  // Text size: larger Arabic, smaller translation. The sizes are saved.
  const sizeOf = (text: string) => {
    const style = screen.getByText(text).props.style;
    return [style].flat(3).reduce((all: Record<string, unknown>, s) => ({ ...all, ...(s as object) }), {}).fontSize;
  };
  expect(sizeOf(arabic()[0]![1]!)).toBe(32);
  await fireEvent.press(screen.getByLabelText('Make Arabic text larger'));
  await fireEvent.press(screen.getByLabelText('Make Arabic text larger'));
  expect(sizeOf(arabic()[0]![1]!)).toBe(36);
  await fireEvent.press(screen.getByLabelText('Make translation text smaller'));
  expect(sizeOf(en.verses[0]![2]!)).toBe(16);
  await settle();
  expect(await saved()).toEqual(expect.objectContaining({ translationId: 'en-saheeh', arabicSize: 36, translationSize: 16 }));

  // Arabic only.
  await fireEvent.press(screen.getByRole('radio', { name: 'Arabic only' }));
  expect(screen.queryByText(en.verses[0]![2]!)).toBeNull();
  expect(screen.getByText(arabic()[0]![1]!)).toBeTruthy();
  await settle();
  expect((await saved()).translationId).toBeNull();

  // The full credits page.
  await fireEvent.press(screen.getByLabelText('Full credits and licences'));
  await settle();
  expect(screen).toHavePathname('/quran/sources');
});
