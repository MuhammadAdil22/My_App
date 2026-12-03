import { darkPalette, lightPalette, resolveScheme, type Palette } from '@/theme/tokens';

function channel(v: number): number {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}
function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

describe.each([
  ['light', lightPalette],
  ['dark', darkPalette],
] as [string, Palette][])('%s palette meets WCAG contrast', (_name, p) => {
  it('body text is at least 4.5:1 on background, surface, and reading background', () => {
    expect(contrast(p.text, p.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(p.text, p.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(p.text, p.reading)).toBeGreaterThanOrEqual(4.5);
  });
  it('muted text is at least 4.5:1 on background and surface', () => {
    expect(contrast(p.textMuted, p.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(p.textMuted, p.surface)).toBeGreaterThanOrEqual(4.5);
  });
  it('button label is at least 4.5:1 on the primary colour', () => {
    expect(contrast(p.onPrimary, p.primary)).toBeGreaterThanOrEqual(4.5);
  });
  it('primary used as text or outline is at least 4.5:1 on the surface', () => {
    expect(contrast(p.primary, p.surface)).toBeGreaterThanOrEqual(4.5);
  });
  it('gold accent is at least 3:1 on the background (non-text UI)', () => {
    expect(contrast(p.accent, p.background)).toBeGreaterThanOrEqual(3);
  });
});

describe('resolveScheme', () => {
  it('follows the device when mode is system', () => {
    expect(resolveScheme('system', 'dark')).toBe('dark');
    expect(resolveScheme('system', 'light')).toBe('light');
    expect(resolveScheme('system', null)).toBe('light');
  });
  it('explicit modes override the device', () => {
    expect(resolveScheme('light', 'dark')).toBe('light');
    expect(resolveScheme('dark', 'light')).toBe('dark');
  });
});
