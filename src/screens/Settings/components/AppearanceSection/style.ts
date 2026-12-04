import { StyleSheet } from 'react-native';

import type { Layout } from '@shared/layout';
import type { ColorTheme } from '@shared/theme';
import { scaleSpace, textRole } from '@shared/layout';
import theme from '@shared/theme';

const createStyles = ({ colors }: ColorTheme, layout: Layout) =>
  StyleSheet.create({
    section: {
      rowGap: scaleSpace(theme.spacing.sm, layout),
    },
    label: {
      ...textRole('caption', layout),
      fontFamily: theme.fonts.semiBold,
      letterSpacing: 0.7,
      textTransform: 'uppercase',
      paddingLeft: scaleSpace(theme.spacing.xs, layout),
      color: colors.muted,
    },
    note: {
      ...textRole('caption', layout),
      fontFamily: theme.fonts.medium,
      paddingLeft: scaleSpace(theme.spacing.xs, layout) + 2,
      color: colors.muted,
    },
  });

export default createStyles;
