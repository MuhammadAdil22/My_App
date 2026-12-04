jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

// Icon glyph rendering depends on native font loading, which Jest cannot do.
// Tests check labels and navigation, not glyphs, so icons render as plain text.
jest.mock('@expo/vector-icons', () => {
  const React = require('react');
  const { Text } = require('react-native');
  const Ionicons = ({ name }: { name: string }) => React.createElement(Text, null, `[${name}]`);
  return { Ionicons };
});

// Native modules cannot run in Jest. Tests use stand-ins from test-utils/ that
// record what the screens ask for and let tests play the part of the phone.
jest.mock('@/lib/library/services', () => require('./test-utils/memoryServices'));
jest.mock('react-native-pdf', () => require('./test-utils/mockPdf'));
jest.mock('expo-audio', () => require('./test-utils/mockAudio'));

// Fonts load from native code. Tests only need the app to start, so fonts count as loaded.
jest.mock('expo-font', () => ({
  ...jest.requireActual('expo-font'),
  useFonts: () => [true, null],
}));
