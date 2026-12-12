import { StyleSheet } from 'react-native';

import type { Layout } from '@shared/layout';
import type { ColorTheme } from '@shared/theme';
import { fitHeight, scaleFont } from '@shared/layout';
import theme from '@shared/theme';
import { hexToRgba } from '@shared/utils';

// Foundation → 3 · Selection controls: a regular track is 40 pt (thumb 32) in forms, sheets and screens; a compact
// one 32 pt (thumb 26) inside cards. Both grow with the text instead of clipping it.
const SIZES = {
  regular: { pad: 4, track: 14, thumb: 32, thumbRadius: 11, font: theme.fontSizes.bodySm, line: 18 },
  compact: { pad: 3, track: 11, thumb: 26, thumbRadius: 8, font: 12.5, line: theme.lineHeights.caption },
} as const;

export type SegmentedSize = keyof typeof SIZES;

const sizeStyles = ({ colors, elevation }: ColorTheme, layout: Layout, size: SegmentedSize) => {
  const metrics = SIZES[size];
  const line = scaleFont(metrics.line, layout);
  // Three options in a row break a word mid-way at accessibility sizes; they stack instead.
  const isStacked = layout.isAccessibilityText;

  return StyleSheet.create({
    track: {
      flexDirection: isStacked ? 'column' : 'row',
      padding: metrics.pad,
      gap: metrics.pad,
      borderRadius: metrics.track,
      backgroundColor: colors.track,
    },
    segment: {
      flex: isStacked ? undefined : 1,
      ...fitHeight(metrics.thumb, line),
      paddingHorizontal: 8,
      borderRadius: metrics.thumbRadius,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      columnGap: 6,
    },
    selected: {
      backgroundColor: colors.elevated,
      ...elevation.segment,
    },
    pressed: {
      backgroundColor: hexToRgba(colors.text, 0.08),
    },
    // Plus Jakarta Sans under-measures its own width and clips the last glyph (see cde3346).
    label: {
      flexShrink: 1,
      paddingRight: 2,
      fontFamily: theme.fonts.bold,
      fontSize: scaleFont(metrics.font, layout),
      lineHeight: line,
      textAlign: 'center',
      color: colors.muted,
    },
    labelActive: {
      color: colors.text,
    },
    count: {
      fontFamily: theme.fonts.semiBold,
      fontSize: scaleFont(metrics.font, layout),
      lineHeight: line,
      color: colors.muted,
    },
  });
};

export const createRegularStyles = (colorTheme: ColorTheme, layout: Layout) =>
  sizeStyles(colorTheme, layout, 'regular');

export const createCompactStyles = (colorTheme: ColorTheme, layout: Layout) =>
  sizeStyles(colorTheme, layout, 'compact');

export const ICON_SIZE: Record<SegmentedSize, number> = { regular: 15, compact: 13 };

export const THUMB_RADIUS: Record<SegmentedSize, number> = {
  regular: SIZES.regular.thumbRadius,
  compact: SIZES.compact.thumbRadius,
};
