import type { ThemeColors } from '@shared/theme';
import { colorThemes } from '@shared/theme';
import { AA_NORMAL, contrastRatio } from '@shared/utils/contrast';

type Role = keyof ThemeColors;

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
    expect(contrastRatio(colors[role], colors[surface])).toBeGreaterThanOrEqual(AA_NORMAL);
  });

  it.each(gradientCard.gradient)('the Total limit card text passes AA on its %s stop', (stop) => {
    expect(contrastRatio(gradientCard.fg, stop)).toBeGreaterThanOrEqual(AA_NORMAL);
    expect(contrastRatio(gradientCard.dim, stop)).toBeGreaterThanOrEqual(AA_NORMAL);
  });
});
