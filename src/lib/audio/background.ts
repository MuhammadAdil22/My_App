import { useEffect } from 'react';
import { Platform } from 'react-native';
import { requestNotificationPermissionsAsync, setAudioModeAsync } from 'expo-audio';

/** Lets audio keep playing with the screen off or the app in the background, and asks for the notification permission. */
export function useBackgroundAudio() {
  useEffect(() => {
    void (async () => {
      try {
        await setAudioModeAsync({
          playsInSilentMode: true,
          shouldPlayInBackground: true,
          interruptionMode: 'doNotMix',
        });
      } catch {
        // Playback still works in the foreground.
      }
      try {
        // Android 13 and newer needs this permission to show the playback notification.
        if (Platform.OS === 'android') await requestNotificationPermissionsAsync();
      } catch {
        // Denied or unavailable: playback works, the notification may be hidden.
      }
    })();
  }, []);
}
