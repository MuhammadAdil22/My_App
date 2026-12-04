import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createLibrary } from '@/lib/library/library';
import { getPhone } from '../test-utils/memoryServices';
import { pdfCalls } from '../test-utils/mockPdf';
import { reopen, seedLibrary } from '../test-utils/seed';
import { mountApp, registerCleanup, settle, tabLabel } from '../test-utils/router';

registerCleanup();
beforeEach(async () => {
  await AsyncStorage.clear();
});

const advance = (ms: number) =>
  act(async () => {
    jest.advanceTimersByTime(ms);
    await Promise.resolve();
  });

it('opens a PDF at the saved page, moves between pages and remembers where you stopped', async () => {
  const phone = getPhone();
  const [seeded] = await seedLibrary(phone, [{ kind: 'quran', name: 'Pashto Quran.pdf', language: 'ps' }]);
  const setup = createLibrary(phone);
  await setup.load();
  await setup.setProgress(seeded!.id, { lastPage: 12, pageCount: 604 });
  pdfCalls.totalPages = 604;

  await mountApp();
  await fireEvent.press(screen.getByLabelText(tabLabel.cloud));
  await settle();
  await waitFor(() => expect(screen.getByText('Page 12 of 604')).toBeTruthy());

  // The viewer opens the exact file at the saved page.
  await fireEvent.press(screen.getByLabelText('Open Pashto Quran'));
  await waitFor(() => expect(pdfCalls.lastProps?.page).toBe(12));
  expect(pdfCalls.lastProps?.source).toEqual({ uri: `file:///library/quran/${seeded!.id}.pdf` });

  // Reading on: the page indicator follows the viewer.
  await act(async () => pdfCalls.lastProps!.onPageChanged(30, 604));
  expect(screen.getByText('Page 30 of 604')).toBeTruthy();
  // Saving waits a moment so scrolling does not write on every page.
  expect((await reopen(phone))[0]?.lastPage).toBe(12);
  await advance(700);
  await waitFor(async () => expect((await reopen(phone))[0]?.lastPage).toBe(30));

  // Next, previous and jump-to-page buttons.
  await fireEvent.press(screen.getByLabelText('Next page'));
  expect(pdfCalls.setPage).toHaveBeenLastCalledWith(31);
  expect(screen.getByText('Page 31 of 604')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Previous page'));
  expect(pdfCalls.setPage).toHaveBeenLastCalledWith(30);
  await fireEvent.changeText(screen.getByLabelText('Go to page'), '9999');
  await fireEvent.press(screen.getByLabelText('Go'));
  expect(pdfCalls.setPage).toHaveBeenLastCalledWith(604); // clamped to the last page
  expect(screen.getByText('Page 604 of 604')).toBeTruthy();
  expect(screen.getByLabelText('Next page').props.accessibilityState.disabled).toBe(true);

  // Leaving saves straight away, and the list shows the new place.
  await fireEvent.press(screen.getByLabelText('Back'));
  await waitFor(async () => expect((await reopen(phone))[0]?.lastPage).toBe(604));
  await settle();
  await waitFor(() => expect(screen.getByText('Page 604 of 604')).toBeTruthy());
});
