import { useSyncExternalStore } from 'react';

/** Stand-in for expo-audio: a player whose status tests can change, and that records every call. */
export interface MockStatus {
  currentTime: number;
  duration: number;
  playing: boolean;
  didJustFinish: boolean;
  isBuffering: boolean;
  isLoaded: boolean;
  playbackRate: number;
  shouldCorrectPitch: boolean;
}

const listeners = new Set<() => void>();
let status: MockStatus = initialStatus();

function initialStatus(): MockStatus {
  return {
    currentTime: 0,
    duration: 600,
    playing: false,
    didJustFinish: false,
    isBuffering: false,
    isLoaded: true,
    playbackRate: 1,
    shouldCorrectPitch: true,
  };
}

export function setStatus(patch: Partial<MockStatus>) {
  status = { ...status, ...patch };
  listeners.forEach((l) => l());
}

export const player = {
  loop: false,
  play: jest.fn(() => setStatus({ playing: true })),
  pause: jest.fn(() => setStatus({ playing: false })),
  seekTo: jest.fn(async (seconds: number) => setStatus({ currentTime: seconds })),
  setPlaybackRate: jest.fn((rate: number) => setStatus({ playbackRate: rate })),
  setActiveForLockScreen: jest.fn(),
  updateLockScreenMetadata: jest.fn(),
  clearLockScreenControls: jest.fn(),
  replace: jest.fn(),
  remove: jest.fn(),
};

export const sources: unknown[] = [];

export const useAudioPlayer = jest.fn((source: unknown) => {
  sources.push(source);
  return player;
});

export const useAudioPlayerStatus = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => status,
  );

export const setAudioModeAsync = jest.fn(async () => {});
export const requestNotificationPermissionsAsync = jest.fn(async () => ({ granted: true, status: 'granted' }));
