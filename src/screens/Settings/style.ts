import { StyleSheet } from 'react-native';

import type { Layout } from '@shared/layout';
import type { ColorTheme } from '@shared/theme';
import { scaleSpace, textRole } from '@shared/layout';
import theme from '@shared/theme';

const createStyles = ({ colors }: ColorTheme, layout: Layout) =>
  StyleSheet.create({
    root: {
      flex: 1,
    },
    title: {
      fontFamily: theme.fonts.semiBold,
      ...textRole('titleLg', layout),
      letterSpacing: theme.letterSpacing.titleLg,
      color: colors.text,
      paddingTop: scaleSpace(theme.spacing.sm, layout),
      paddingBottom: scaleSpace(theme.spacing.md, layout),
    },
    content: {
      rowGap: scaleSpace(theme.spacing.xl, layout),
      paddingBottom: scaleSpace(theme.spacing.xl, layout),
    },
    logout: {
      marginTop: scaleSpace(theme.spacing.xs, layout),
    },
    version: {
      ...textRole('caption', layout),
      fontFamily: theme.fonts.medium,
      textAlign: 'center',
      color: colors.muted,
    },
  });

export default createStyles;
