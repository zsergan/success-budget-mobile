import { StyleSheet } from 'react-native';

import type { Layout } from '@shared/layout';
import type { ColorTheme } from '@shared/theme';
import { scaleFont, scaleSpace } from '@shared/layout';
import theme from '@shared/theme';

const createStyles = ({ colors }: ColorTheme, layout: Layout) =>
  StyleSheet.create({
    root: {
      marginTop: scaleSpace(22, layout),
      marginBottom: scaleSpace(10, layout),
      rowGap: scaleSpace(10, layout),
    },
    title: {
      fontFamily: theme.fonts.semiBold,
      fontSize: scaleFont(theme.fontSizes.bodyLg, layout),
      lineHeight: scaleFont(theme.lineHeights.bodyLg, layout),
      letterSpacing: -0.2,
      color: colors.text,
    },
    // Each 32-pt pill sits in a 44-pt target; the margins keep the pills where the design puts them.
    modes: {
      marginVertical: -6,
      flexDirection: 'row',
      flexWrap: 'wrap',
      columnGap: scaleSpace(7, layout),
    },
  });

export default createStyles;
