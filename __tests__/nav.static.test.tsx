import { screen } from 'expo-router/testing-library';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { mountApp, registerCleanup, tabLabel } from '../test-utils/router';

registerCleanup();
beforeEach(async () => {
  await AsyncStorage.clear();
});

it('shows the five tabs in order, each as a tab button', async () => {
  await mountApp();
  const tabs = screen
    .getAllByRole('button')
    .map((b) => b.props.accessibilityLabel as string)
    .filter((label) => label.includes(', tab, '));
  expect(tabs).toEqual(Object.values(tabLabel));
});

it('Home lists every required section', async () => {
  await mountApp();
  for (const title of [
    'Continue Reading',
    'Continue Listening',
    'Recently Played',
    'Favorite Surahs',
    'Popular Reciters',
    'Daily Reading Goal',
    'Recently Uploaded Documents',
    'Public Library',
    'Personal Library',
  ]) {
    expect(screen.getByText(title)).toBeTruthy();
  }
});
