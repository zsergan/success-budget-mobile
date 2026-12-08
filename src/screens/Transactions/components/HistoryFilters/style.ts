import { StyleSheet } from 'react-native';

import type { Layout } from '@shared/layout';
import type { ColorTheme } from '@shared/theme';
import { capRole, scaleFont } from '@shared/layout';
import theme from '@shared/theme';

// Header chips (Transactions.dc.html, tx-rules): 32 pt fills inside 44 pt targets, a set one solid text colour.
const TARGET = 44;
const FILL = 32;
export const CHIP_TARGET_SLOP = { top: (TARGET - FILL) / 2, bottom: (TARGET - FILL) / 2 };

const createStyles = ({ colors, glass }: ColorTheme, layout: Layout) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      columnGap: 6,
    },
    target: {
      maxWidth: '100%',
      minHeight: TARGET,
      justifyContent: 'center',
    },
    chip: {
      maxWidth: '100%',
      minHeight: FILL,
      borderRadius: 11,
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: glass.chip,
    },
    chipSet: {
      backgroundColor: colors.text,
    },
    chipBody: {
      flexShrink: 1,
      minHeight: FILL,
      paddingHorizontal: 9,
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: 5,
    },
    leading: {
      marginLeft: -5,
    },
    chipBodyClearable: {
      paddingRight: 4,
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
    clear: {
      alignSelf: 'stretch',
      paddingLeft: 2,
      paddingRight: 9,
      justifyContent: 'center',
    },
  });

export default createStyles;
