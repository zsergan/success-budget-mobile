import type { ViewStyle } from 'react-native';

import { AppColor } from '@shared/enums';

export type ColorSchemeName = 'light' | 'dark';

// The colour roles of Foundation.dc.html → Palette and surfaces. Each is a text, fill or border role; a text role
// passes 4.5:1 on every surface it is drawn on (theme.contrast.test.ts).
export interface ThemeColors {
  bg: string;
  // Every content card, on `bg` with a 1 px `hairline` and no shadow.
  surface: string;
  // Sheets, dialogs, toasts and inputs.
  elevated: string;
  // Inset tiles, segments and skeletons.
  track: string;
  hairline: string;
  // Behind a sheet.
  scrim: string;
  text: string;
  // Meta, hints, placeholders and chart labels.
  muted: string;
  // Amber as a fill only; as text or a meaningful icon it is `accentText`.
  accent: string;
  onAccent: string;
  accentText: string;
  secondary: string;
  onSecondary: string;
  // One red for text and fills.
  danger: string;
  onDanger: string;
  // One green for text and fills.
  ok: string;
  // Message surfaces (banners, notices, consequences) and their borders.
  tDanger: string;
  dangerBorder: string;
  tWarn: string;
  warnBorder: string;
  tOk: string;
  okBorder: string;
  tInfo: string;
}

export interface ThemeElevation {
  // Elevation 1 (card) and 2 (modal), per Foundation.dc.html.
  card: ViewStyle;
  modal: ViewStyle;
  // The raised segment of a segmented control.
  segment: ViewStyle;
  fab: ViewStyle;
  // The large primary button's glow; the dark theme drops it.
  accentGlow: ViewStyle;
  // Lighter than `modal`, which suits a sheet rather than a small floating surface.
  toast: ViewStyle;
  // Something lifted over the content for a moment: a dragged row, a chart tooltip.
  lifted: ViewStyle;
  // A menu card under its trigger (Foundation → 3 · Menu).
  menu: ViewStyle;
}

// The slate gradient card the Total limit is drawn on, with its own text and inset tones.
export interface GradientCardAppearance {
  gradient: [string, string];
  fg: string;
  dim: string;
  // The translucent tint behind the boxes inside the card.
  inner: string;
}

// The liquid glass of the floating tab panel and Home's header, as in Home Page and Wallets.dc.html. Each tint is
// drawn over a blur; with Reduce Transparency the panel is `colors.elevated` and the header `colors.bg`.
export interface GlassAppearance {
  panel: string;
  // The header's tint at its top and where its lower edge starts to fade, then `colors.bg` at zero alpha.
  header: [string, string];
  headerClear: string;
  outline: string;
  // A control drawn on glass, and the softer fill of an icon box, badge or selected tab.
  chip: string;
  fill: string;
  fillActive: string;
  shadow: ViewStyle;
}

// Data colours outside the roles, as in stats-shared.js: the Other bucket and deleted categories or members.
export interface ChartAppearance {
  other: string;
  deleted: string;
}

// A custom colour picker's thumbs, white in both themes as they sit on any colour, with a thin ring around them.
export interface ColorPickerAppearance {
  thumb: string;
  thumbRing: string;
}

export interface CategoryAppearance {
  stroke: string;
  tint: string;
}

export interface ColorTheme {
  scheme: ColorSchemeName;
  colors: ThemeColors;
  elevation: ThemeElevation;
  gradientCard: GradientCardAppearance;
  glass: GlassAppearance;
  chart: ChartAppearance;
  colorPicker: ColorPickerAppearance;
  categories: Record<AppColor, CategoryAppearance>;
}

const lightColors: ThemeColors = {
  bg: '#F6F7F9',
  surface: '#FCFDFE',
  elevated: '#FFFFFF',
  track: '#E8EBEF',
  hairline: '#E3E7EC',
  scrim: 'rgba(20,26,36,0.42)',
  text: '#1D2430',
  muted: '#5C6777',
  accent: '#FFB020',
  onAccent: '#231704',
  accentText: '#8A5406',
  secondary: '#1D2430',
  onSecondary: '#FCFDFE',
  danger: '#B8352A',
  onDanger: '#FFFFFF',
  ok: '#23724A',
  tDanger: '#FDECEA',
  dangerBorder: '#F3C8C1',
  tWarn: '#FFF6E4',
  warnBorder: '#F4DFB0',
  tOk: '#E9F6EE',
  okBorder: '#C2E5CF',
  tInfo: '#EAEEF4',
};

const darkColors: ThemeColors = {
  bg: '#0E1218',
  surface: '#161C25',
  elevated: '#1F2733',
  track: '#252E3B',
  hairline: '#2A3340',
  scrim: 'rgba(4,6,10,0.66)',
  text: '#F2F4F8',
  muted: '#9AA6B8',
  accent: '#FFB020',
  onAccent: '#1C1201',
  accentText: '#FFB020',
  secondary: '#2C3645',
  onSecondary: '#F2F4F8',
  danger: '#FF8A7D',
  onDanger: '#1C0F0D',
  ok: '#5FD08C',
  tDanger: '#2A1A18',
  dangerBorder: '#4C2B26',
  tWarn: '#2B2110',
  warnBorder: '#4D3A15',
  tOk: '#12261B',
  okBorder: '#26492F',
  tInfo: '#1C2431',
};

const LIGHT_SHADOW = '#1D2430';
const DARK_SHADOW = '#000000';

const fabElevation: ViewStyle = {
  shadowColor: lightColors.accent,
  shadowOpacity: 0.5,
  shadowOffset: { width: 0, height: 8 },
  shadowRadius: 16,
};

const lightElevation: ThemeElevation = {
  card: {
    shadowColor: LIGHT_SHADOW,
    shadowOpacity: 0.15,
    shadowOffset: { width: 0, height: 0 },
    shadowRadius: 10,
  },
  modal: {
    shadowColor: LIGHT_SHADOW,
    shadowOpacity: 0.28,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 24,
  },
  segment: {
    shadowColor: LIGHT_SHADOW,
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 8,
  },
  fab: fabElevation,
  accentGlow: { boxShadow: '0 12px 26px -12px rgba(255, 176, 32, 0.7)' },
  toast: { boxShadow: '0 6px 20px -6px rgba(29, 36, 48, 0.18), 0 1px 2px rgba(29, 36, 48, 0.06)' },
  lifted: {
    shadowColor: LIGHT_SHADOW,
    shadowOpacity: 0.18,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 14,
    elevation: 6,
  },
  menu: { boxShadow: '0 18px 40px -14px rgba(29, 36, 48, 0.45), 0 0 0 0.5px rgba(29, 36, 48, 0.1)' },
};

// A shadow barely reads on a dark background, so surfaces there separate by tone and hairlines instead.
const darkElevation: ThemeElevation = {
  card: {
    shadowColor: DARK_SHADOW,
    shadowOpacity: 0.6,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
  },
  modal: {
    shadowColor: DARK_SHADOW,
    shadowOpacity: 0.75,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 24,
  },
  segment: {
    shadowColor: DARK_SHADOW,
    shadowOpacity: 0.6,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
  },
  fab: fabElevation,
  accentGlow: {},
  toast: { boxShadow: '0 8px 24px -6px rgba(0, 0, 0, 0.6)' },
  lifted: {
    shadowColor: DARK_SHADOW,
    shadowOpacity: 0.5,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 14,
    elevation: 6,
  },
  menu: { boxShadow: '0 18px 40px -14px rgba(0, 0, 0, 0.8), 0 0 0 0.5px rgba(255, 255, 255, 0.1)' },
};

// Per Limits.dc.html's Total limit card ("Slate gradient"); angle and stops in TotalLimitCard.
const lightGradientCard: GradientCardAppearance = {
  gradient: ['#2f3a4b', '#1d2430'],
  fg: '#fdfdfe',
  dim: '#a6b1c1',
  inner: 'rgba(253,253,254,.09)',
};

const darkGradientCard: GradientCardAppearance = {
  gradient: ['#1a2230', '#0f1520'],
  fg: '#f2f4f8',
  dim: '#8794a8',
  inner: 'rgba(255,176,32,.12)',
};

const lightGlass: GlassAppearance = {
  panel: 'rgba(255,255,255,0.74)',
  header: ['rgba(246,247,249,0.8)', 'rgba(246,247,249,0.7)'],
  headerClear: 'rgba(246,247,249,0)',
  outline: 'rgba(29,36,48,0.08)',
  chip: 'rgba(29,36,48,0.06)',
  fill: 'rgba(29,36,48,0.07)',
  fillActive: 'rgba(29,36,48,0.14)',
  shadow: { boxShadow: '0 10px 30px -14px rgba(29, 36, 48, 0.3)' },
};

const darkGlass: GlassAppearance = {
  panel: 'rgba(31,39,51,0.72)',
  header: ['rgba(14,18,24,0.8)', 'rgba(14,18,24,0.7)'],
  headerClear: 'rgba(14,18,24,0)',
  outline: 'rgba(255,255,255,0.1)',
  chip: 'rgba(255,255,255,0.08)',
  fill: 'rgba(255,255,255,0.1)',
  fillActive: 'rgba(255,255,255,0.18)',
  shadow: { boxShadow: '0 10px 30px -12px rgba(0, 0, 0, 0.7)' },
};

const lightChart: ChartAppearance = { other: '#8B95A3', deleted: '#C3C9D2' };
const darkChart: ChartAppearance = { other: '#6B7688', deleted: '#3B4452' };

const colorPicker: ColorPickerAppearance = { thumb: '#FFFFFF', thumbRing: 'rgba(0,0,0,0.35)' };

export type Rgb = [number, number, number];

// The app colours as flat tones; see Categories.dc.html's COLORS array.
const CATEGORY_RGB: Record<ColorSchemeName, Record<AppColor, Rgb>> = {
  light: {
    [AppColor.SLATE]: [47, 58, 75],
    [AppColor.AMBER]: [180, 114, 13],
    [AppColor.EVERGREEN]: [36, 97, 74],
    [AppColor.INDIGO]: [54, 66, 138],
    [AppColor.CLAY]: [152, 64, 47],
    [AppColor.PLUM]: [102, 48, 95],
  },
  dark: {
    [AppColor.SLATE]: [147, 163, 189],
    [AppColor.AMBER]: [240, 180, 85],
    [AppColor.EVERGREEN]: [95, 174, 140],
    [AppColor.INDIGO]: [143, 155, 224],
    [AppColor.CLAY]: [224, 139, 118],
    [AppColor.PLUM]: [207, 143, 198],
  },
};

const CATEGORY_TINT_ALPHA: Record<ColorSchemeName, number> = { light: 0.1, dark: 0.16 };

// A category's glyph in the tone itself, its tile in the same tone at the theme's tint.
export const categoryAppearanceOf = ([r, g, b]: Rgb, scheme: ColorSchemeName): CategoryAppearance => ({
  stroke: `rgb(${r},${g},${b})`,
  tint: `rgba(${r},${g},${b},${CATEGORY_TINT_ALPHA[scheme]})`,
});

const buildCategories = (scheme: ColorSchemeName) =>
  Object.fromEntries(
    Object.values(AppColor).map((color) => [color, categoryAppearanceOf(CATEGORY_RGB[scheme][color], scheme)]),
  ) as Record<AppColor, CategoryAppearance>;

export const colorThemes: Record<ColorSchemeName, ColorTheme> = {
  light: {
    scheme: 'light',
    colors: lightColors,
    elevation: lightElevation,
    gradientCard: lightGradientCard,
    glass: lightGlass,
    chart: lightChart,
    colorPicker,
    categories: buildCategories('light'),
  },
  dark: {
    scheme: 'dark',
    colors: darkColors,
    elevation: darkElevation,
    gradientCard: darkGradientCard,
    glass: darkGlass,
    chart: darkChart,
    colorPicker,
    categories: buildCategories('dark'),
  },
};

const theme = {
  fonts: {
    regular: 'PlusJakartaSans-Regular',
    medium: 'PlusJakartaSans-Medium',
    semiBold: 'PlusJakartaSans-SemiBold',
    bold: 'PlusJakartaSans-Bold',
  },
  // fontSizes/lineHeights/letterSpacing are parallel maps keyed by the same token names.
  fontSizes: {
    display: 38,
    titleLg: 28,
    titleMd: 22,
    titleSm: 20,
    bodyLg: 16,
    label: 14,
    bodySm: 13,
    caption: 12,
    micro: 11,
  },
  lineHeights: {
    display: 40,
    titleLg: 34,
    titleMd: 28,
    titleSm: 26,
    bodyLg: 22,
    label: 20,
    bodySm: 19,
    caption: 16,
    micro: 14,
  },
  // Only steps with non-zero tracking in the design; the rest use the platform default.
  letterSpacing: {
    display: -1.2,
    titleLg: -0.6,
    titleMd: -0.3,
    titleSm: -0.2,
    micro: 0.6,
  },
  radius: {
    sm: 12,
    md: 14,
    lg: 20,
  },
  spacing: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
    xxl: 24,
  },
};

export default theme;
