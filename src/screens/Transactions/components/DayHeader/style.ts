import { StyleSheet } from 'react-native';

import type { Layout } from '@shared/layout';
import type { ColorTheme } from '@shared/theme';
import { scaleFont, scaleSpace } from '@shared/layout';
import theme from '@shared/theme';

const LINE_HEIGHT = 20;

const createStyles = ({ colors }: ColorTheme, layout: Layout) =>
  StyleSheet.create({
    row: {
      minHeight: 24,
      flexDirection: 'row',
      alignItems: 'baseline',
      justifyContent: 'space-between',
      columnGap: scaleSpace(theme.spacing.md, layout),
    },
    rowWrapped: {
      flexWrap: 'wrap',
    },
    // It fills the room beside the total: a row that hugs its text is measured a pixel short and wraps the date.
    heading: {
      flexGrow: 1,
      flexShrink: 1,
      minWidth: 0,
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'baseline',
      columnGap: scaleSpace(6, layout),
    },
    name: {
      fontFamily: theme.fonts.semiBold,
      fontSize: scaleFont(theme.fontSizes.label, layout),
      lineHeight: scaleFont(LINE_HEIGHT, layout),
      color: colors.text,
    },
    detail: {
      fontFamily: theme.fonts.medium,
      fontSize: scaleFont(theme.fontSizes.bodySm, layout),
      lineHeight: scaleFont(LINE_HEIGHT, layout),
      color: colors.muted,
    },
    total: {
      flexShrink: 0,
      marginLeft: 'auto',
      // Plus Jakarta Bold under-measures a hugging label and clips its last glyph (see cde3346).
      paddingRight: 2,
      fontFamily: theme.fonts.bold,
      fontSize: scaleFont(theme.fontSizes.bodySm, layout),
      lineHeight: scaleFont(LINE_HEIGHT, layout),
      color: colors.text,
    },
  });

export default createStyles;
