import { StyleSheet } from 'react-native';

import type { Layout } from '@shared/layout';
import type { ColorTheme } from '@shared/theme';
import { capRole, scaleFont } from '@shared/layout';
import theme from '@shared/theme';

// Header chips (Transactions.dc.html, tx-rules): 32 pt fills inside 44 pt targets, a set one solid text colour. The
// fill is drawn behind the chip's actions, which take its whole 44 pt height: hitSlop past a 32 pt parent is lost.
const TARGET = 44;
const FILL = 32;
const FILL_INSET = (TARGET - FILL) / 2;
const EDGE = 9;

const createStyles = ({ colors, glass }: ColorTheme, layout: Layout) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      columnGap: 6,
    },
    chip: {
      maxWidth: '100%',
      minHeight: TARGET,
      flexDirection: 'row',
    },
    fill: {
      ...StyleSheet.absoluteFill,
      top: FILL_INSET,
      bottom: FILL_INSET,
      borderRadius: 11,
      backgroundColor: glass.chip,
    },
    fillSet: {
      backgroundColor: colors.text,
    },
    chipBody: {
      flexShrink: 1,
      minHeight: TARGET,
      paddingHorizontal: EDGE,
      paddingVertical: FILL_INSET,
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: 5,
    },
    leading: {
      marginLeft: -5,
    },
    chipBodyClearable: {
      paddingRight: 0,
    },
    // Plus Jakarta Sans under-measures its own width and clips the last glyph (see cde3346).
    chipText: {
      flexShrink: 1,
      paddingRight: 2,
      fontFamily: theme.fonts.bold,
      fontSize: capRole('titleMd', scaleFont(theme.fontSizes.caption, layout), layout),
      lineHeight: capRole('titleMd', scaleFont(theme.lineHeights.caption, layout), layout),
      color: colors.text,
    },
    chipTextSet: {
      color: colors.bg,
    },
    // A full target of its own beside the label's, the ✕ at the chip's usual end padding.
    clear: {
      width: TARGET,
      minHeight: TARGET,
      paddingRight: EDGE,
      alignItems: 'flex-end',
      justifyContent: 'center',
    },
  });

export default createStyles;
