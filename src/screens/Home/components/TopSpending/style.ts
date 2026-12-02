import { StyleSheet } from 'react-native';

import type { Layout } from '@shared/layout';
import type { ColorTheme } from '@shared/theme';
import { scaleFont, scaleSpace } from '@shared/layout';
import theme from '@shared/theme';

// Shared by Home's two breakdown blocks (Home Page and Wallets.dc.html's bars and assignment cards).
export const createBreakdownStyles = ({ colors }: ColorTheme, layout: Layout) =>
  StyleSheet.create({
    title: {
      marginTop: scaleSpace(theme.spacing.xxl, layout),
    },
    card: {
      marginTop: scaleSpace(10, layout),
      borderRadius: 18,
      paddingHorizontal: scaleSpace(14, layout),
      paddingVertical: 6,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.hairline,
    },
    cardAssignment: {
      paddingVertical: 4,
    },
    row: {
      minHeight: 54,
      paddingVertical: scaleSpace(10, layout),
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: scaleSpace(11, layout),
    },
    rowAssignment: {
      paddingVertical: scaleSpace(theme.spacing.sm, layout),
    },
    rowSeparated: {
      borderTopWidth: 1,
      borderTopColor: colors.hairline,
    },
    rowPressed: {
      opacity: 0.6,
    },
    body: {
      flex: 1,
      minWidth: 0,
      rowGap: scaleSpace(6, layout),
    },
    bodyAssignment: {
      rowGap: scaleSpace(5, layout),
    },
    // Under large text the amount took the whole line and cut the name to a letter or two; it goes below instead.
    line: {
      flexDirection: layout.isLargeText ? 'column' : 'row',
      alignItems: layout.isLargeText ? 'flex-start' : 'center',
      columnGap: scaleSpace(theme.spacing.sm, layout),
      rowGap: 2,
    },
    name: {
      flex: layout.isLargeText ? undefined : 1,
      minWidth: 0,
      fontFamily: theme.fonts.semiBold,
      fontSize: scaleFont(theme.fontSizes.label, layout),
      lineHeight: scaleFont(theme.lineHeights.label, layout),
      color: colors.text,
    },
    nameMuted: {
      color: colors.muted,
    },
    amount: {
      fontFamily: theme.fonts.bold,
      fontSize: scaleFont(theme.fontSizes.label, layout),
      lineHeight: scaleFont(theme.lineHeights.label, layout),
      color: colors.text,
    },
    track: {
      height: 6,
      borderRadius: 3,
      overflow: 'hidden',
      backgroundColor: colors.track,
    },
    fill: {
      height: 6,
      borderRadius: 3,
    },
    // The assignment bars are a step thinner than the category ones.
    trackThin: {
      height: 5,
    },
    fillThin: {
      height: 5,
    },
    sub: {
      marginTop: 2,
      fontFamily: theme.fonts.medium,
      fontSize: scaleFont(theme.fontSizes.caption, layout),
      lineHeight: scaleFont(theme.lineHeights.caption, layout),
      color: colors.muted,
    },
    empty: {
      marginTop: scaleSpace(theme.spacing.sm, layout),
      fontFamily: theme.fonts.medium,
      fontSize: scaleFont(theme.fontSizes.bodySm, layout),
      lineHeight: scaleFont(theme.lineHeights.bodySm, layout),
      color: colors.muted,
    },
    more: {
      minHeight: 44,
      borderTopWidth: 1,
      borderTopColor: colors.hairline,
      alignItems: 'center',
      justifyContent: 'center',
    },
    // Plus Jakarta Sans under-measures its own width and clips the last glyph (see cde3346).
    moreText: {
      paddingRight: 2,
      fontFamily: theme.fonts.semiBold,
      fontSize: scaleFont(theme.fontSizes.bodySm, layout),
      color: colors.text,
    },
    iconPlaceholder: {
      width: 34,
      height: 34,
      borderRadius: 11,
    },
    avatarPlaceholder: {
      width: 34,
      height: 34,
      borderRadius: 17,
    },
    namePlaceholder: {
      height: 11,
      marginVertical: (scaleFont(theme.lineHeights.label, layout) - 11) / 2,
    },
    amountPlaceholder: {
      width: 56,
      height: 11,
      marginVertical: (scaleFont(theme.lineHeights.label, layout) - 11) / 2,
    },
    placeholder: {
      minHeight: 96,
      alignItems: 'center',
      justifyContent: 'center',
      rowGap: scaleSpace(theme.spacing.sm, layout),
    },
    retry: {
      paddingRight: 2,
      fontFamily: theme.fonts.semiBold,
      fontSize: scaleFont(theme.fontSizes.bodySm, layout),
      color: colors.text,
      textDecorationLine: 'underline',
    },
  });

export default createBreakdownStyles;
