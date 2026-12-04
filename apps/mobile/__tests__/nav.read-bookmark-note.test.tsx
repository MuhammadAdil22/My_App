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

it('bookmarks an ayah, writes and deletes a note, and finds the bookmark again from the Read tab', async () => {
  await mountApp();
  await fireEvent.press(screen.getByLabelText(tabLabel.read));
  await settle();
  await fireEvent.press(screen.getByLabelText('Open surah 1, Al-Faatiha'));
  await settle();

  // Bookmark.
  await fireEvent.press(screen.getByLabelText('Bookmark ayah 2'));
  expect(screen.getByLabelText('Remove bookmark from ayah 2')).toBeTruthy();
  expect(screen.getByLabelText('Bookmark ayah 3')).toBeTruthy();
  await settle();
  expect((await saved()).bookmarks).toEqual([expect.objectContaining({ surah: 1, ayah: 2 })]);

  // Note: write, save, edit, delete.
  await fireEvent.press(screen.getByLabelText('Add note to ayah 3'));
  await fireEvent.changeText(screen.getByLabelText('Your note for ayah 3'), 'Remember this ayah');
  await fireEvent.press(screen.getByLabelText('Save note'));
  expect(screen.getByText('Remember this ayah')).toBeTruthy();
  expect(screen.queryByLabelText('Your note for ayah 3')).toBeNull();
  await settle();
  expect((await saved()).notes['1:3'].text).toBe('Remember this ayah');

  await fireEvent.press(screen.getByLabelText('Edit note of ayah 3'));
  expect(screen.getByLabelText('Your note for ayah 3').props.value).toBe('Remember this ayah');
  await fireEvent.changeText(screen.getByLabelText('Your note for ayah 3'), 'Changed');
  await fireEvent.press(screen.getByLabelText('Cancel'));
  expect(screen.getByText('Remember this ayah')).toBeTruthy(); // cancel keeps the old note
  await fireEvent.press(screen.getByLabelText('Edit note of ayah 3'));
  await fireEvent.press(screen.getByLabelText('Delete note'));
  expect(screen.queryByText('Remember this ayah')).toBeNull();
  await settle();
  expect((await saved()).notes).toEqual({});

  // The bookmark is listed on the Read tab and opens the ayah.
  await fireEvent.press(screen.getByLabelText('Back'));
  await settle();
  await fireEvent.press(screen.getByLabelText('Open Al-Faatiha 2'));
  await settle();
  expect(screen).toHavePathname('/quran/1');
  expect(screen).toHaveSearchParams({ surah: '1', ayah: '2' });

  // Removing the bookmark.
  await fireEvent.press(screen.getByLabelText('Remove bookmark from ayah 2'));
  await settle();
  expect((await saved()).bookmarks).toEqual([]);
});
