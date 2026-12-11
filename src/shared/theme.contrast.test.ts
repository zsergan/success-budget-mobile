import type { ThemeColors } from '@shared/theme';
import { colorThemes } from '@shared/theme';

type Role = keyof ThemeColors;

const AA_NORMAL = 4.5;

// WCAG 2.x relative luminance and contrast ratio of two opaque #RRGGBB colours.
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((start) => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255;

    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });

  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const contrast = (a: string, b: string) => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);

  return (light + 0.05) / (dark + 0.05);
};

const PLAIN_SURFACES: Role[] = ['bg', 'surface', 'elevated', 'track'];
const MESSAGE_SURFACES: Role[] = ['tDanger', 'tWarn', 'tOk', 'tInfo'];

// Each text role and the surfaces it may be drawn on, per Foundation.dc.html → Palette and surfaces. Amber (`accent`)
// is a fill only and never text; a label on a fill uses that fill's on-role, and a selected chip draws `bg` on `text`.
const ALLOWED: [Role, Role[]][] = [
  ['text', [...PLAIN_SURFACES, ...MESSAGE_SURFACES]],
  ['muted', [...PLAIN_SURFACES, ...MESSAGE_SURFACES]],
  ['accentText', [...PLAIN_SURFACES, 'tWarn']],
  ['danger', [...PLAIN_SURFACES, 'tDanger']],
  ['ok', [...PLAIN_SURFACES, 'tOk']],
  ['onAccent', ['accent']],
  ['onSecondary', ['secondary']],
  ['onDanger', ['danger']],
  ['bg', ['text']],
];

describe.each(Object.values(colorThemes))('$scheme theme contrast', ({ colors, gradientCard }) => {
  const pairs = ALLOWED.flatMap(([role, surfaces]) => surfaces.map((surface) => [role, surface] as const));

  it.each(pairs)('%s passes AA on %s', (role, surface) => {
    expect(contrast(colors[role], colors[surface])).toBeGreaterThanOrEqual(AA_NORMAL);
  });

  it.each(gradientCard.gradient)('the Total limit card text passes AA on its %s stop', (stop) => {
    expect(contrast(gradientCard.fg, stop)).toBeGreaterThanOrEqual(AA_NORMAL);
    expect(contrast(gradientCard.dim, stop)).toBeGreaterThanOrEqual(AA_NORMAL);
  });
});

describe('contrast', () => {
  it('matches the WCAG reference values', () => {
    expect(contrast('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrast('#5C6777', '#E8EBEF')).toBeCloseTo(4.8, 1);
    expect(contrast('#798393', '#FFFFFF')).toBeLessThan(AA_NORMAL);
  });
});
