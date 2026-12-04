import { StyleSheet } from 'react-native';

import type { Layout } from '@shared/layout';
import type { ColorTheme } from '@shared/theme';
import { inset, scaleSpace, textRole } from '@shared/layout';
import theme from '@shared/theme';

const createStyles = ({ colors }: ColorTheme, layout: Layout) =>
  StyleSheet.create({
    content: {
      rowGap: scaleSpace(theme.spacing.lg, layout),
      paddingHorizontal: inset(theme.spacing.xl, layout),
      paddingTop: scaleSpace(theme.spacing.xs, layout),
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      columnGap: scaleSpace(theme.spacing.md, layout),
    },
    title: {
      ...textRole('titleSm', layout),
      flex: 1,
      fontFamily: theme.fonts.bold,
      color: colors.text,
    },
    closeButton: {
      width: 32,
      height: 32,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.track,
    },
  });

export default createStyles;
