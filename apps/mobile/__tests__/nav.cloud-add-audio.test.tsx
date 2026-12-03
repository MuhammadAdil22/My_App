import { fireEvent, screen, waitFor } from 'expo-router/testing-library';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getPhone, mp3Bytes } from '../test-utils/memoryServices';
import { mountApp, registerCleanup, settle, tabLabel } from '../test-utils/router';

registerCleanup();
beforeEach(async () => {
  await AsyncStorage.clear();
});

it('adding several MP3s keeps the good ones and explains why others were skipped', async () => {
  const phone = getPhone();
  phone.nextPick = [
    phone.stage('Surah_Fatiha.mp3', mp3Bytes(1), 'audio/mpeg'),
    phone.stage('notes.txt', new TextEncoder().encode('not audio')),
    phone.stage('Surah_Ikhlas.mp3', mp3Bytes(2), 'audio/mpeg'),
    phone.stage('Fatiha copy.mp3', mp3Bytes(1), 'audio/mpeg'), // same bytes as the first
  ];

  await mountApp();
  await fireEvent.press(screen.getByLabelText(tabLabel.cloud));
  await settle();
  await fireEvent.press(screen.getByLabelText('Add MP3 audio'));

  await waitFor(() => expect(screen.getByText('Surah Ikhlas')).toBeTruthy());
  expect(screen.getByText('Surah Fatiha')).toBeTruthy();
  const summary = screen.getByText(/^Added 2\./);
  expect(summary.props.children).toContain('Skipped 2:');
  expect(summary.props.children).toContain('• notes.txt: not a valid file of this type');
  expect(summary.props.children).toContain('• Fatiha copy.mp3: already in your library as "Surah Fatiha"');
  expect(phone.libraryFiles()).toHaveLength(2);
  // The button is usable again after the import finishes.
  expect(screen.getByLabelText('Add MP3 audio').props.accessibilityState.disabled).toBe(false);
});
