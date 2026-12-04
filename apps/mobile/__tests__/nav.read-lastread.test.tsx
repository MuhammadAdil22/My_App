import { FlatList } from 'react-native';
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

it('remembers the ayah on screen, offers to continue on Home and Read, and scrolls to the requested ayah', async () => {
  await mountApp();
  await fireEvent.press(screen.getByLabelText(tabLabel.read));
  await settle();
  expect(screen.queryByLabelText(/^Continue reading/)).toBeNull();
  await fireEvent.press(screen.getByLabelText('Open surah 1, Al-Faatiha'));
  await settle();

  // The list reports which ayahs are on screen; the first one is remembered.
  await act(async () => {
    fireEvent(screen.getByTestId('reader-list'), 'viewableItemsChanged', {
      viewableItems: [{ item: { ayah: 4 } }, { item: { ayah: 3 } }, { item: { ayah: 5 } }],
    });
  });
  await settle();
  expect((await saved()).lastRead).toEqual({ surah: 1, ayah: 3 });

  // Back on the Read tab and on Home, "Continue reading" points at it.
  await fireEvent.press(screen.getByLabelText('Back'));
  await settle();
  expect(screen.getByLabelText('Continue reading: Al-Faatiha, ayah 3')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText(tabLabel.home));
  await settle();
  expect(screen.getByLabelText('Continue reading: Al-Faatiha, ayah 3')).toBeTruthy();

  // Opening it asks the list to scroll to that ayah once the list has been measured.
  const scroll = jest.spyOn(FlatList.prototype, 'scrollToIndex').mockImplementation(() => {});
  await fireEvent.press(screen.getByLabelText('Continue reading: Al-Faatiha, ayah 3'));
  await settle();
  expect(screen).toHavePathname('/quran/1');
  expect(screen).toHaveSearchParams({ surah: '1', ayah: '3' });
  expect(scroll).not.toHaveBeenCalled();
  await act(async () => {
    fireEvent(screen.getByTestId('reader-list'), 'contentSizeChange', 360, 4000);
  });
  expect(scroll).toHaveBeenCalledTimes(1);
  expect(scroll).toHaveBeenCalledWith({ index: 2, animated: false });
  // Further size changes (text size, footnotes) never jump again.
  await act(async () => {
    fireEvent(screen.getByTestId('reader-list'), 'contentSizeChange', 360, 4400);
  });
  expect(scroll).toHaveBeenCalledTimes(1);
});
