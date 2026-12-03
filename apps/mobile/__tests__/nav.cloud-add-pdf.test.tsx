import { fireEvent, screen, waitFor } from 'expo-router/testing-library';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getPhone, pdfBytes } from '../test-utils/memoryServices';
import { reopen } from '../test-utils/seed';
import { mountApp, registerCleanup, settle, tabLabel } from '../test-utils/router';

registerCleanup();
beforeEach(async () => {
  await AsyncStorage.clear();
});

it('adding a Pashto Quran PDF lists it with its language and stores the file unchanged', async () => {
  const phone = getPhone();
  const original = pdfBytes('pashto');
  phone.nextPick = [phone.stage('Pashto_Quran.pdf', original, 'application/pdf')];

  await mountApp();
  await fireEvent.press(screen.getByLabelText(tabLabel.cloud));
  await settle();
  expect(screen.getAllByText('Nothing added yet.')).toHaveLength(3);

  // Pashto is the default language for Quran PDFs; press it anyway to show the choice works.
  await fireEvent.press(screen.getByRole('radio', { name: 'پښتو' }));
  await fireEvent.press(screen.getByLabelText('Add Quran PDF'));

  await waitFor(() => expect(screen.getByText('Pashto Quran')).toBeTruthy());
  expect(screen.getByText('Added 1.')).toBeTruthy();
  expect(screen.getByText(/^پښتو · \d+ B$/)).toBeTruthy();
  expect(screen.getAllByText('Nothing added yet.')).toHaveLength(2);

  // Same bytes on disk, and still there after a restart.
  const [stored] = phone.libraryFiles();
  expect(phone.disk.get(stored!)).toEqual(original);
  const saved = await reopen(phone);
  expect(saved.map((i) => [i.kind, i.title, i.language])).toEqual([['quran', 'Pashto Quran', 'ps']]);
});
