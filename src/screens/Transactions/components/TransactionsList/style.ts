import { StyleSheet } from 'react-native';

import type { Layout } from '@shared/layout';
import type { ColorTheme } from '@shared/theme';
import { scaleFont, scaleSpace, screenPadding } from '@shared/layout';
import theme from '@shared/theme';

// SectionList has no group wrapper: the gaps between days and from a day to its card are the header's margins.
const createStyles = ({ colors }: ColorTheme, layout: Layout) =>
  StyleSheet.create({
    body: {
      flex: 1,
    },
    container: {
      paddingHorizontal: screenPadding(layout),
    },
    dayHeader: {
      marginTop: scaleSpace(18, layout),
      marginBottom: scaleSpace(theme.spacing.sm, layout),
    },
    pageStatus: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: scaleSpace(theme.spacing.sm, layout),
      marginTop: scaleSpace(theme.spacing.lg, layout),
    },
    pageError: {
      fontFamily: theme.fonts.medium,
      fontSize: scaleFont(theme.fontSizes.micro, layout),
      lineHeight: scaleFont(theme.lineHeights.micro, layout),
      color: colors.muted,
    },
    pageRetry: {
      // Plus Jakarta SemiBold under-measures a hugging label and clips its last glyph (see cde3346).
      paddingRight: 2,
      fontFamily: theme.fonts.semiBold,
      fontSize: scaleFont(theme.fontSizes.micro, layout),
      lineHeight: scaleFont(theme.lineHeights.micro, layout),
      color: colors.accentText,
    },
  });

export default createStyles;
