import { StyleSheet } from 'react-native';

import type { Layout } from '@shared/layout';
import type { ColorTheme } from '@shared/theme';
import { fitHeight } from '@shared/layout';
import theme from '@shared/theme';
import { hexToRgba } from '@shared/utils';
import type { LabelScale } from '../metrics';
import { chipLabel, EDGE, ICON_SIZE, PILL, ROUND, TARGET } from '../metrics';

const COUNT_SIZE = 18;
export const LEADING_ICON_SIZE = 14;

// The fill is drawn behind the chip's actions, which take its whole 44-pt height: hitSlop past a 32-pt parent is lost.
export const FILL_INSET = (TARGET - PILL) / 2;

// A focused × gets a pill-high circle of its own around the icon, inside its 44-pt target.
const CLEAR_CIRCLE_RIGHT = EDGE + ICON_SIZE / 2 - PILL / 2;
export const CLEAR_RING_INSET = {
  top: FILL_INSET,
  right: CLEAR_CIRCLE_RIGHT,
  bottom: FILL_INSET,
  left: TARGET - CLEAR_CIRCLE_RIGHT - PILL,
};

const createStyles = ({ colors, glass }: ColorTheme, layout: Layout) => {
  const label = chipLabel(layout, 'free');
  const glassLabel = chipLabel(layout, 'header');
  const fixedLabel = chipLabel(layout, 'fixed');
  const count = (scale: LabelScale) => chipLabel(layout, scale, theme.fontSizes.micro, theme.lineHeights.micro);

  return StyleSheet.create({
    chip: {
      maxWidth: '100%',
      minHeight: TARGET,
      flexDirection: 'row',
    },
    fill: {
      ...StyleSheet.absoluteFill,
      top: FILL_INSET,
      bottom: FILL_INSET,
      borderRadius: ROUND,
      backgroundColor: colors.track,
    },
    fillGlass: {
      backgroundColor: glass.chip,
    },
    fillPressed: {
      backgroundColor: hexToRgba(colors.text, 0.08),
    },
    fillActive: {
      backgroundColor: colors.text,
    },
    fillOpen: {
      borderWidth: 1.5,
      borderColor: colors.text,
    },
    body: {
      flexShrink: 1,
      minHeight: TARGET,
      paddingHorizontal: EDGE,
      paddingVertical: FILL_INSET,
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: 6,
    },
    bodyClearable: {
      paddingRight: 0,
    },
    leading: {
      marginLeft: -7,
    },
    // Plus Jakarta Sans under-measures its own width and clips the last glyph (see cde3346).
    label: {
      flexShrink: 1,
      paddingRight: 2,
      fontFamily: theme.fonts.bold,
      ...label,
      color: colors.text,
    },
    labelGlass: glassLabel,
    labelFixed: fixedLabel,
    labelActive: {
      color: colors.bg,
    },
    // The number of filters a chip stands for, in the chip's text colour with its fill's colour as text.
    count: {
      minWidth: COUNT_SIZE,
      ...fitHeight(COUNT_SIZE, count('free').lineHeight),
      paddingHorizontal: 5,
      borderRadius: ROUND,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.text,
    },
    countActive: {
      backgroundColor: colors.bg,
    },
    countLabel: {
      fontFamily: theme.fonts.bold,
      ...count('free'),
      color: colors.bg,
    },
    countLabelGlass: count('header'),
    countLabelFixed: count('fixed'),
    countLabelActive: {
      color: colors.text,
    },
    // A full target of its own beside the label's, the × at the chip's usual end padding.
    clear: {
      width: TARGET,
      minHeight: TARGET,
      paddingRight: EDGE,
      alignItems: 'flex-end',
      justifyContent: 'center',
    },
  });
};

export default createStyles;
