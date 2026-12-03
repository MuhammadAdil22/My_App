import { Alert } from 'react-native';
import { fireEvent, screen, waitFor } from 'expo-router/testing-library';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getPhone } from '../test-utils/memoryServices';
import { reopen, seedLibrary } from '../test-utils/seed';
import { mountApp, registerCleanup, settle, tabLabel } from '../test-utils/router';

registerCleanup();
beforeEach(async () => {
  await AsyncStorage.clear();
});

it('deleting asks first, cancelling keeps the file, confirming removes it from the phone', async () => {
  const phone = getPhone();
  await seedLibrary(phone, [{ kind: 'book', name: 'Tafsir.pdf', language: 'ur' }]);
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});

  await mountApp();
  await fireEvent.press(screen.getByLabelText(tabLabel.cloud));
  await settle();
  await waitFor(() => expect(screen.getByText('Tafsir')).toBeTruthy());

  // Cancel: the dialog was shown, nothing is deleted.
  await fireEvent.press(screen.getByLabelText('Delete Tafsir'));
  expect(alert).toHaveBeenCalledTimes(1);
  const [title, message, buttons] = alert.mock.calls[0]!;
  expect(title).toBe('Delete this file?');
  expect(message).toBe('"Tafsir" will be removed from this phone. Your original file is not touched.');
  expect(buttons!.map((b) => b.text)).toEqual(['Cancel', 'Delete']);
  buttons![0]!.onPress?.();
  await settle();
  expect(screen.getByText('Tafsir')).toBeTruthy();
  expect(phone.libraryFiles()).toHaveLength(1);

  // Confirm: the row, the file and the saved entry are all gone.
  await fireEvent.press(screen.getByLabelText('Delete Tafsir'));
  const confirmButtons = alert.mock.calls[1]![2]!;
  confirmButtons[1]!.onPress?.();
  await waitFor(() => expect(screen.queryByText('Tafsir')).toBeNull());
  expect(phone.libraryFiles()).toEqual([]);
  expect(await reopen(phone)).toEqual([]);
});
