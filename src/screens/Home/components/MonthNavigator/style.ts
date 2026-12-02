import { StyleSheet } from 'react-native';

import type { Layout } from '@shared/layout';
import type { ColorTheme } from '@shared/theme';
import { scaleFont } from '@shared/layout';
import theme from '@shared/theme';

export const RETURN_ROW_FONT_SCALE = 1.05;
const TARGET = 44;

const createStyles = ({ colors, glass }: ColorTheme, layout: Layout) =>
  StyleSheet.create({
    row: {
      minHeight: TARGET,
      flexDirection: 'row',
      alignItems: 'center',
    },
    arrowTouch: {
      width: TARGET,
      height: TARGET,
      alignItems: 'center',
      justifyContent: 'center',
    },
    arrowChip: {
      width: 32,
      height: 32,
      borderRadius: 11,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: glass.chip,
    },
    arrowDisabled: {
      opacity: 0.3,
    },
    // Wraps under accessibility sizes rather than cut the month short; each line stays centred.
    center: {
      flex: 1,
      minWidth: 0,
      minHeight: TARGET,
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      justifyContent: 'center',
      columnGap: 4,
    },
    // Plus Jakarta Sans under-measures its own width and clips the last glyph (see cde3346).
    label: {
      paddingRight: 2,
      textAlign: 'center',
      fontFamily: theme.fonts.bold,
      fontSize: scaleFont(15, layout),
      lineHeight: scaleFont(20, layout),
      letterSpacing: -0.2,
      color: colors.text,
    },
    sub: {
      paddingLeft: 4,
      paddingRight: 2,
      fontFamily: theme.fonts.semiBold,
      fontSize: scaleFont(11.5, layout),
      lineHeight: scaleFont(20, layout),
      color: colors.muted,
    },
    returnTouch: {
      minHeight: TARGET,
      paddingHorizontal: 2,
      justifyContent: 'center',
    },
    returnTouchRow: {
      paddingHorizontal: 6,
    },
    returnChip: {
      minHeight: 26,
      paddingHorizontal: 9,
      borderRadius: 9,
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: 4,
      backgroundColor: colors.secondary,
    },
    returnChipRow: {
      minHeight: 28,
      paddingHorizontal: 11,
      borderRadius: 10,
      columnGap: 5,
    },
    returnText: {
      paddingRight: 2,
      fontFamily: theme.fonts.bold,
      fontSize: scaleFont(11.5, layout),
      lineHeight: scaleFont(14, layout),
      color: colors.onSecondary,
    },
    returnTextRow: {
      fontSize: scaleFont(12, layout),
      lineHeight: scaleFont(15, layout),
    },
    returnRow: {
      minHeight: TARGET,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });

export default createStyles;
