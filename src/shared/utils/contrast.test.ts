import { AA_NORMAL, contrastRatio, overlay } from './contrast';

describe('contrastRatio', () => {
  it('matches the WCAG reference values', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrastRatio('#5C6777', '#E8EBEF')).toBeCloseTo(4.8, 1);
    expect(contrastRatio('#798393', '#FFFFFF')).toBeLessThan(AA_NORMAL);
  });

  it('paints a translucent foreground over the background first', () => {
    expect(contrastRatio('rgba(0, 0, 0, 0)', '#FFFFFF')).toBeCloseTo(1, 5);
    expect(contrastRatio('#00000080', '#FFFFFF')).toBeCloseTo(contrastRatio('#7F7F7F', '#FFFFFF'), 2);
  });
});

describe('overlay', () => {
  it('paints each layer over the one below', () => {
    expect(overlay('#FFFFFF')).toBe('#ffffff');
    expect(overlay('#FFFFFF', '#000000')).toBe('#000000');
    expect(overlay('#FFFFFF', 'rgba(0, 0, 0, 0.5)')).toBe('#808080');
    expect(overlay('#FFFFFF', '#00000080', 'transparent')).toBe('#7f7f7f');
    expect(overlay('#000000', 'rgba(255,255,255,.5)', '#FF0000')).toBe('#ff0000');
  });
});
