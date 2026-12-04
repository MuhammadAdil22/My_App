import { act, renderRouter } from 'expo-router/testing-library';
import RootLayout from '@/app/_layout';
import TabsLayout from '@/app/(tabs)/_layout';
import Home from '@/app/(tabs)/index';
import Read from '@/app/(tabs)/read';
import Listen from '@/app/(tabs)/listen';
import Cloud from '@/app/(tabs)/cloud';
import Profile from '@/app/(tabs)/profile';
import PdfScreen from '@/app/pdf/[id]';
import AudioScreen from '@/app/audio/[id]';
import ReaderScreen from '@/app/quran/[surah]';
import SourcesScreen from '@/app/quran/sources';
import ReciterScreen from '@/app/reciter/[slug]';
import PlayScreen from '@/app/play/[slug]/[surah]';

/**
 * The router test library keeps global state and runs on fake timers, so each
 * interaction lives in its own test file (Jest gives every file a fresh module
 * registry). Register `registerCleanup()` once per file.
 */
export function registerCleanup() {
  // Top level, so it runs after React Native Testing Library's own unmount.
  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });
}

/** Lets pending effects and promises (such as loading saved preferences) finish. */
export async function settle() {
  for (let i = 0; i < 3; i++) {
    await act(async () => {
      jest.advanceTimersByTime(100);
      await Promise.resolve();
    });
  }
}

export async function mountApp() {
  await renderRouter(
    {
      _layout: RootLayout,
      '(tabs)/_layout': TabsLayout,
      '(tabs)/index': Home,
      '(tabs)/read': Read,
      '(tabs)/listen': Listen,
      '(tabs)/cloud': Cloud,
      '(tabs)/profile': Profile,
      'pdf/[id]': PdfScreen,
      'audio/[id]': AudioScreen,
      'quran/[surah]': ReaderScreen,
      'quran/sources': SourcesScreen,
      'reciter/[slug]': ReciterScreen,
      'play/[slug]/[surah]': PlayScreen,
    },
    { initialUrl: '/' },
  );
  await settle();
}

export const tabLabel = {
  home: 'Home, tab, 1 of 5',
  read: 'Read, tab, 2 of 5',
  listen: 'Listen, tab, 3 of 5',
  cloud: 'My Cloud, tab, 4 of 5',
  profile: 'Profile, tab, 5 of 5',
} as const;
