import { StyleSheet } from 'react-native';

import type { Layout } from '@shared/layout';
import type { ColorTheme } from '@shared/theme';
import { scaleFont, scaleSpace } from '@shared/layout';
import theme from '@shared/theme';

const createStyles = ({ colors }: ColorTheme, layout: Layout) =>
  StyleSheet.create({
    root: {
      minHeight: 44,
      paddingVertical: 6,
      paddingHorizontal: scaleSpace(theme.spacing.sm, layout),
      borderRadius: theme.radius.sm,
      borderTopWidth: 1,
      borderTopColor: colors.hairline,
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      columnGap: scaleSpace(theme.spacing.sm, layout),
      rowGap: 2,
    },
    pressed: {
      backgroundColor: colors.track,
    },
    label: {
      paddingRight: 2,
      fontFamily: theme.fonts.bold,
      fontSize: scaleFont(theme.fontSizes.bodySm, layout),
      color: colors.text,
    },
    more: {
      flex: 1,
      paddingRight: 2,
      fontFamily: theme.fonts.semiBold,
      fontSize: scaleFont(theme.fontSizes.caption, layout),
      color: colors.muted,
      fontVariant: ['tabular-nums'],
    },
  });

export default createStyles;
