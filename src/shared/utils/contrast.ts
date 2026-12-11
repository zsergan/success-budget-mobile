// WCAG 2.x contrast of colours as the theme and its styles write them: #RRGGBB, #RRGGBBAA and rgba(r, g, b, a).

type Rgba = [number, number, number, number];

export const AA_NORMAL = 4.5;

const parseColor = (color: string): Rgba => {
  if (color === 'transparent') return [0, 0, 0, 0];

  const functional = /^rgba?\(([^)]+)\)$/.exec(color);
  if (functional) {
    const [r, g, b, a = 1] = functional[1].split(',').map(Number);

    return [r, g, b, a];
  }

  const hex = color.replace('#', '');
  const channel = (start: number) => parseInt(hex.slice(start, start + 2), 16);

  return [channel(0), channel(2), channel(4), hex.length === 8 ? channel(6) / 255 : 1];
};

const paint = ([r, g, b, a]: Rgba, under: Rgba): Rgba => [
  r * a + under[0] * (1 - a),
  g * a + under[1] * (1 - a),
  b * a + under[2] * (1 - a),
  1,
];

const toHex = ([r, g, b]: Rgba) => `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;

// Paints each layer, translucent or not, over an opaque base, the first layer lowest.
export const overlay = (base: string, ...layers: string[]) =>
  toHex(layers.reduce((under, layer) => paint(parseColor(layer), under), parseColor(base)));

const luminance = ([r, g, b]: Rgba) => {
  const [lr, lg, lb] = [r, g, b].map((value) => {
    const channel = value / 255;

    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });

  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
};

// The background must be opaque; a translucent foreground is painted over it first.
export const contrastRatio = (foreground: string, background: string) => {
  const under = parseColor(background);
  const [light, dark] = [luminance(paint(parseColor(foreground), under)), luminance(under)].sort((x, y) => y - x);

  return (light + 0.05) / (dark + 0.05);
};
