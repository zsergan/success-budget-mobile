import { StyleSheet } from 'react-native';

import type { Layout } from '@shared/layout';
import type { ColorTheme } from '@shared/theme';
import { scaleFont, scaleSpace } from '@shared/layout';
import theme from '@shared/theme';

const createStyles = ({ colors }: ColorTheme, layout: Layout) =>
  StyleSheet.create({
    title: {
      marginTop: scaleSpace(theme.spacing.xxl, layout),
    },
    card: {
      marginTop: scaleSpace(10, layout),
      borderRadius: 20,
      paddingHorizontal: scaleSpace(10, layout),
      paddingVertical: 4,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.hairline,
    },
    row: {
      minHeight: 62,
      justifyContent: 'center',
      paddingVertical: scaleSpace(theme.spacing.sm, layout),
      paddingHorizontal: 4,
    },
    rowSeparated: {
      borderTopWidth: 1,
      borderTopColor: colors.hairline,
    },
    empty: {
      paddingVertical: scaleSpace(theme.spacing.md, layout),
      paddingHorizontal: 4,
      fontFamily: theme.fonts.medium,
      fontSize: scaleFont(theme.fontSizes.bodySm, layout),
      lineHeight: scaleFont(theme.lineHeights.bodySm, layout),
      color: colors.muted,
    },
    loadingContainer: {
      height: 120,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });

export default createStyles;
