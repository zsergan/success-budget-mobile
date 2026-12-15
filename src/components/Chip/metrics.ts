import type { Layout } from '@shared/layout';
import { cappedSize, capRole, scaleFont } from '@shared/layout';
import theme from '@shared/theme';

// Foundation → 3 · Selection controls: a 32-pt pill (40 with an avatar or two lines) inside a 44-pt target.
export const TARGET = 44;
export const PILL = 32;
export const TALL_PILL = 40;
export const EDGE = 14;
// Fully rounded at any height the text grows it to.
export const ROUND = 999;
export const ICON_SIZE = 12;

// How far a label follows the system text size: chips in the pinned glass header stop at the headings' cap, so the
// header never covers what it filters; a pushed header's trailing chip keeps its size.
export type LabelScale = 'free' | 'header' | 'fixed';

export const chipLabel = (
  layout: Layout,
  scale: LabelScale,
  fontSize = 12.5,
  lineHeight: number = theme.lineHeights.caption,
) => {
  const size = (value: number) =>
    scale === 'free' ? value : scale === 'header' ? capRole('titleMd', value, layout) : cappedSize(value, 1, layout);

  return {
    fontSize: size(scaleFont(fontSize, layout)),
    lineHeight: size(scaleFont(lineHeight, layout)),
  };
};
