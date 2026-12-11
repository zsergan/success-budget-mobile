import { AppColor } from '@shared/enums';
import { colorThemes } from '@shared/theme';

describe('colorThemes', () => {
  const { light, dark } = colorThemes;

  it('gives both schemes the same tokens', () => {
    expect(Object.keys(dark.colors).sort()).toEqual(Object.keys(light.colors).sort());
    expect(Object.keys(dark.elevation).sort()).toEqual(Object.keys(light.elevation).sort());
    expect(Object.keys(dark.glass).sort()).toEqual(Object.keys(light.glass).sort());
    expect(Object.keys(dark.chart).sort()).toEqual(Object.keys(light.chart).sort());
  });

  it('gives every app color a category appearance in both schemes', () => {
    for (const scheme of [light, dark]) {
      expect(Object.keys(scheme.categories).sort()).toEqual(Object.values(AppColor).sort());
    }
  });

  it('keeps every role but the scrim as six-digit hex, so alpha can be applied to it', () => {
    for (const { colors } of [light, dark]) {
      const { scrim: _scrim, ...hexRoles } = colors;
      for (const value of Object.values(hexRoles)) expect(value).toMatch(/^#[0-9A-F]{6}$/i);
    }
  });

  it('keeps what is drawn on a sheet apart from the sheet in both schemes', () => {
    for (const { colors } of [light, dark]) {
      expect(colors.hairline).not.toBe(colors.elevated);
      expect(colors.text).not.toBe(colors.elevated);
    }
  });

  it('builds the category tint from the same tone as its stroke', () => {
    expect(light.categories[AppColor.AMBER]).toEqual({ stroke: 'rgb(180,114,13)', tint: 'rgba(180,114,13,0.1)' });
    expect(dark.categories[AppColor.AMBER]).toEqual({ stroke: 'rgb(240,180,85)', tint: 'rgba(240,180,85,0.16)' });
  });
});
