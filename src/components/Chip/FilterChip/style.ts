import { StyleSheet } from 'react-native';

import type { Layout } from '@shared/layout';
import type { ColorTheme } from '@shared/theme';
import theme from '@shared/theme';
import { hexToRgba } from '@shared/utils';
import { chipLabel, EDGE, ICON_SIZE, PILL, ROUND, TARGET } from '../metrics';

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
