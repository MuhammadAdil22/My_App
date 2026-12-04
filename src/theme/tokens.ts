export type ThemeMode = 'system' | 'light' | 'dark';
export type ColorScheme = 'light' | 'dark';

export interface Palette {
  /** App background (cream in light mode, charcoal in dark mode). */
  background: string;
  /** Cards and elevated surfaces. */
  surface: string;
  surfaceAlt: string;
  /** Background of the Quran reading area. Readability first, no decoration. */
  reading: string;
  text: string;
  textMuted: string;
  /** Deep emerald brand colour. Used for buttons and active states. */
  primary: string;
  onPrimary: string;
  /** Subtle gold accent. Used for thin lines, icons and small highlights. */
  accent: string;
  border: string;
  danger: string;
}

export const lightPalette: Palette = {
  background: '#F7F2E6',
  surface: '#FFFDF7',
  surfaceAlt: '#EFE8D6',
  reading: '#FBF6E9',
  text: '#1F2623',
  textMuted: '#55605A',
  primary: '#0B5D45',
  onPrimary: '#FFFFFF',
  accent: '#8A6C22',
  border: '#E0D6BC',
  danger: '#B3261E',
};

export const darkPalette: Palette = {
  background: '#101412',
  surface: '#1A201D',
  surfaceAlt: '#232B27',
  reading: '#161B18',
  text: '#F1EBDC',
  textMuted: '#A9B2AC',
  primary: '#35B58B',
  onPrimary: '#06231A',
  accent: '#D9B764',
  border: '#2E3833',
  danger: '#F2B8B5',
};

export const palettes: Record<ColorScheme, Palette> = {
  light: lightPalette,
  dark: darkPalette,
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 14, lg: 20, pill: 999 } as const;
/** Minimum touch target on Android (Material guideline, dp). */
export const minTouchTarget = 48;

export const typography = {
  title: { fontSize: 24, fontWeight: '700' as const, lineHeight: 32 },
  heading: { fontSize: 18, fontWeight: '600' as const, lineHeight: 26 },
  body: { fontSize: 16, fontWeight: '400' as const, lineHeight: 24 },
  caption: { fontSize: 13, fontWeight: '400' as const, lineHeight: 18 },
};

/** Pure helper: which colour scheme to use for a mode and the device setting. */
export function resolveScheme(
  mode: ThemeMode,
  system: ColorScheme | null | undefined,
): ColorScheme {
  if (mode === 'light' || mode === 'dark') return mode;
  return system === 'dark' ? 'dark' : 'light';
}
