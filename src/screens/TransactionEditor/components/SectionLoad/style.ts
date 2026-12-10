import { StyleSheet } from 'react-native';

import type { Layout } from '@shared/layout';
import type { ColorTheme } from '@shared/theme';
import { scaleSpace } from '@shared/layout';
import theme from '@shared/theme';

const createStyles = ({ colors }: ColorTheme, layout: Layout) =>
  StyleSheet.create({
    root: {
      minHeight: 60,
      borderRadius: scaleSpace(theme.spacing.lg, layout),
      paddingHorizontal: scaleSpace(theme.spacing.md, layout) + 2,
      paddingVertical: scaleSpace(theme.spacing.md, layout),
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: scaleSpace(theme.spacing.md, layout),
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: colors.faint,
    },
    loading: {
      justifyContent: 'center',
    },
  });

export default createStyles;
