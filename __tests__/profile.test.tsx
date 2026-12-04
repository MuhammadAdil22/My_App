import React from 'react';
import { I18nManager, Text } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import Profile from '@/app/(tabs)/profile';
import { I18nProvider, useI18n } from '@/i18n/I18nProvider';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';

const metrics = { frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

function Probe() {
  const { scheme, mode } = useTheme();
  const { t, isRtl, needsRestart } = useI18n();
  return (
    <Text testID="probe">{`${mode}|${scheme}|${t('tabs.read')}|${isRtl}|${needsRestart}`}</Text>
  );
}

async function setup(opts: { onLocaleChange?: jest.Mock; onModeChange?: jest.Mock } = {}) {
  return await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <ThemeProvider initialMode="light" onModeChange={opts.onModeChange}>
        <I18nProvider initialLocale="en" onLocaleChange={opts.onLocaleChange}>
          <Probe />
          <Profile />
        </I18nProvider>
      </ThemeProvider>
    </SafeAreaProvider>,
  );
}

const probe = () => screen.getByTestId('probe').props.children as string;

describe('Profile settings', () => {
  const forceRTL = jest.spyOn(I18nManager, 'forceRTL').mockImplementation(() => {});
  const allowRTL = jest.spyOn(I18nManager, 'allowRTL').mockImplementation(() => {});
  beforeEach(() => {
    forceRTL.mockClear();
    allowRTL.mockClear();
  });

  it('switches to dark mode and reports the change', async () => {
    const onModeChange = jest.fn();
    await setup({ onModeChange });
    expect(probe()).toContain('light|light');
    await fireEvent.press(screen.getByText('Dark'));
    expect(probe()).toContain('dark|dark');
    expect(onModeChange).toHaveBeenCalledWith('dark');
  });

  it('switches to Urdu: labels change, RTL is requested, and the choice is reported', async () => {
    const onLocaleChange = jest.fn();
    await setup({ onLocaleChange });
    await fireEvent.press(screen.getByText('اردو'));
    expect(probe()).toContain('پڑھیں');
    expect(allowRTL).toHaveBeenCalledWith(true);
    expect(forceRTL).toHaveBeenCalledWith(true);
    expect(onLocaleChange).toHaveBeenCalledWith('ur');
    expect(screen.getByText('پروفائل')).toBeTruthy();
  });

  it('switching back to English requests LTR', async () => {
    await setup();
    await fireEvent.press(screen.getByText('العربية'));
    expect(forceRTL).toHaveBeenLastCalledWith(true);
    await fireEvent.press(screen.getByText('English'));
    expect(forceRTL).toHaveBeenLastCalledWith(false);
    expect(probe()).toContain('Read');
  });
});
