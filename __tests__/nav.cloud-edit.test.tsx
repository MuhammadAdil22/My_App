import { fireEvent, screen, waitFor } from 'expo-router/testing-library';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getPhone } from '../test-utils/memoryServices';
import { reopen, seedLibrary } from '../test-utils/seed';
import { mountApp, registerCleanup, settle, tabLabel } from '../test-utils/router';

registerCleanup();
beforeEach(async () => {
  await AsyncStorage.clear();
});

it('renaming a recording and naming its reciter is saved, and an empty title is refused', async () => {
  const phone = getPhone();
  await seedLibrary(phone, [{ kind: 'audio', name: 'track01.mp3' }]);

  await mountApp();
  await fireEvent.press(screen.getByLabelText(tabLabel.cloud));
  await settle();
  await waitFor(() => expect(screen.getByText('track01')).toBeTruthy());

  // An empty title is refused and nothing changes.
  await fireEvent.press(screen.getByLabelText('Edit track01'));
  await fireEvent.changeText(screen.getByLabelText('Title'), '   ');
  await fireEvent.press(screen.getByLabelText('Save track01'));
  await waitFor(() => expect(screen.getByText('The title must be 1 to 200 characters.')).toBeTruthy());

  // A good title and reciter are saved.
  await fireEvent.changeText(screen.getByLabelText('Title'), 'Surah Al-Fatiha');
  await fireEvent.changeText(screen.getByLabelText('Reciter'), 'Saud Al-Shuraim');
  await fireEvent.press(screen.getByLabelText('Save track01'));
  await waitFor(() => expect(screen.getByText('Surah Al-Fatiha')).toBeTruthy());
  expect(screen.getByText(/^Saud Al-Shuraim · /)).toBeTruthy();
  expect(screen.queryByText('track01')).toBeNull();

  const saved = await reopen(phone);
  expect(saved.map((i) => [i.title, i.reciter])).toEqual([['Surah Al-Fatiha', 'Saud Al-Shuraim']]);
});
