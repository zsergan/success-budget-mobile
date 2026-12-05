import { StyleSheet } from 'react-native';

import type { Layout } from '@shared/layout';
import type { ColorTheme } from '@shared/theme';
import { capRole, scaleFont, scaleSpace } from '@shared/layout';
import theme from '@shared/theme';

const createStyles = ({ colors }: ColorTheme, layout: Layout) =>
  StyleSheet.create({
    title: {
      marginTop: scaleSpace(theme.spacing.xxl, layout),
    },
    card: {
      marginTop: scaleSpace(10, layout),
      borderRadius: 20,
      paddingHorizontal: scaleSpace(theme.spacing.lg, layout),
      paddingTop: scaleSpace(theme.spacing.lg, layout),
      paddingBottom: scaleSpace(14, layout),
      rowGap: scaleSpace(10, layout),
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.hairline,
    },
    cardPressed: {
      opacity: 0.7,
    },
    label: {
      fontFamily: theme.fonts.bold,
      fontSize: scaleFont(12.5, layout),
      lineHeight: scaleFont(theme.lineHeights.caption, layout),
      color: colors.muted,
    },
    // Under large text the amount of the limit wraps below what is left of it.
    totalLine: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'baseline',
      columnGap: 6,
    },
    // Capped like the month's net (and its suffix with it), so the amount keeps to one line in the card on an SE at
    // the largest sizes; the trailing padding is for Plus Jakarta Sans, which under-measures and clips its last glyph (see cde3346).
    totalMain: {
      paddingRight: 2,
      fontFamily: theme.fonts.bold,
      fontSize: capRole('display', scaleFont(22, layout), layout),
      lineHeight: capRole('display', scaleFont(28, layout), layout),
      letterSpacing: -0.6,
      color: colors.text,
    },
    totalOf: {
      paddingRight: 2,
      fontFamily: theme.fonts.semiBold,
      fontSize: capRole('display', scaleFont(13, layout), layout),
      lineHeight: capRole('display', scaleFont(18, layout), layout),
      color: colors.muted,
    },
    over: {
      color: colors.dangerText,
    },
    track: {
      height: 6,
      borderRadius: 4,
      overflow: 'hidden',
      backgroundColor: colors.track,
    },
    trackTotal: {
      height: 8,
    },
    fill: {
      height: 6,
      borderRadius: 4,
    },
    footer: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      columnGap: 10,
    },
    footerText: {
      paddingRight: 2,
      fontFamily: theme.fonts.semiBold,
      fontSize: scaleFont(theme.fontSizes.caption, layout),
      lineHeight: scaleFont(theme.lineHeights.caption, layout),
      color: colors.muted,
    },
    lastDay: {
      color: colors.text,
    },
    row: {
      paddingTop: 4,
      paddingBottom: 6,
      rowGap: 6,
    },
    rowSeparated: {
      paddingTop: scaleSpace(10, layout),
      borderTopWidth: 1,
      borderTopColor: colors.hairline,
    },
    // Under large text the amounts go below the name rather than cut it to a letter or two.
    rowLine: {
      flexDirection: layout.isLargeText ? 'column' : 'row',
      alignItems: layout.isLargeText ? 'flex-start' : 'baseline',
      justifyContent: 'space-between',
      columnGap: scaleSpace(theme.spacing.sm, layout),
      rowGap: 2,
    },
    rowName: {
      flexShrink: 1,
      minWidth: 0,
      fontFamily: theme.fonts.semiBold,
      fontSize: scaleFont(theme.fontSizes.label, layout),
      lineHeight: scaleFont(theme.lineHeights.label, layout),
      color: colors.text,
    },
    rowAmount: {
      paddingRight: 2,
      fontFamily: theme.fonts.semiBold,
      fontSize: scaleFont(13, layout),
      lineHeight: scaleFont(18, layout),
      color: colors.muted,
    },
  });

export default createStyles;
