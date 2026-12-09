import { StyleSheet } from 'react-native';

import type { Layout } from '@shared/layout';
import type { ColorTheme } from '@shared/theme';
import { scaleFont, scaleSpace } from '@shared/layout';
import theme from '@shared/theme';

import { DONUT_SIZE } from './donutGeometry';

// The supplementary ring beside its total; under large text it moves above the total so the figures keep the width.
const createStyles = ({ colors }: ColorTheme, layout: Layout) =>
  StyleSheet.create({
    root: {
      flexDirection: 'row',
      flexWrap: layout.isLargeText ? 'wrap' : 'nowrap',
      alignItems: 'center',
      columnGap: scaleSpace(14, layout),
      rowGap: scaleSpace(10, layout),
    },
    ring: {
      width: DONUT_SIZE,
      height: DONUT_SIZE,
    },
    icon: {
      ...StyleSheet.absoluteFill,
      alignItems: 'center',
      justifyContent: 'center',
    },
    total: {
      flexGrow: 1,
      flexShrink: 1,
      flexBasis: layout.isLargeText ? '100%' : 0,
      minWidth: 0,
      rowGap: 2,
    },
    label: {
      paddingRight: 2,
      fontFamily: theme.fonts.semiBold,
      fontSize: scaleFont(theme.fontSizes.micro, layout),
      lineHeight: scaleFont(theme.lineHeights.micro, layout),
      color: colors.muted,
    },
    amount: {
      paddingRight: 2,
      fontFamily: theme.fonts.bold,
      fontSize: scaleFont(21, layout),
      lineHeight: scaleFont(26, layout),
      letterSpacing: -0.5,
      color: colors.text,
      fontVariant: ['tabular-nums'],
    },
    sub: {
      paddingRight: 2,
      fontFamily: theme.fonts.semiBold,
      fontSize: scaleFont(theme.fontSizes.micro, layout),
      lineHeight: scaleFont(theme.lineHeights.micro, layout),
      color: colors.muted,
      fontVariant: ['tabular-nums'],
    },
    // A 30-pt fill in a 44-pt target.
    clear: {
      minHeight: 44,
      justifyContent: 'center',
    },
    clearFill: {
      minHeight: 30,
      paddingHorizontal: scaleSpace(10, layout),
      borderRadius: 10,
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: 5,
      backgroundColor: colors.track,
    },
    clearText: {
      paddingRight: 2,
      fontFamily: theme.fonts.bold,
      fontSize: scaleFont(theme.fontSizes.caption, layout),
      color: colors.text,
    },
  });

export default createStyles;
