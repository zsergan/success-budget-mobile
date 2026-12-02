import { StyleSheet } from 'react-native';

import type { Layout } from '@shared/layout';
import type { ColorTheme } from '@shared/theme';
import { capRole, scaleFont, scaleSpace } from '@shared/layout';
import theme from '@shared/theme';

const createStyles = ({ colors }: ColorTheme, layout: Layout) =>
  StyleSheet.create({
    // Home Page and Wallets.dc.html's summary card.
    card: {
      marginTop: scaleSpace(10, layout),
      borderRadius: 22,
      padding: scaleSpace(18, layout),
      rowGap: scaleSpace(14, layout),
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.hairline,
    },
    // Under large text the badge goes below the month rather than squeeze its name.
    labelRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      columnGap: scaleSpace(theme.spacing.sm, layout),
      rowGap: 6,
    },
    label: {
      flexShrink: 1,
      fontFamily: theme.fonts.bold,
      fontSize: scaleFont(12.5, layout),
      lineHeight: scaleFont(theme.lineHeights.caption, layout),
      color: colors.muted,
    },
    badge: {
      marginLeft: 'auto',
      minHeight: 22,
      borderRadius: 8,
      paddingHorizontal: 8,
      justifyContent: 'center',
    },
    badgeOk: {
      backgroundColor: colors.okSoft,
    },
    badgeDanger: {
      backgroundColor: colors.dangerSoft,
    },
    badgeNeutral: {
      backgroundColor: colors.track,
    },
    // Plus Jakarta Sans under-measures its own width and clips the last glyph (see cde3346).
    badgeText: {
      paddingRight: 2,
      fontFamily: theme.fonts.bold,
      fontSize: scaleFont(theme.fontSizes.micro, layout),
    },
    // The month's figure follows the width fully, so it keeps its room in the card on an SE.
    net: {
      fontFamily: theme.fonts.bold,
      fontSize: capRole('display', scaleFont(40, layout, 1), layout),
      lineHeight: capRole('display', scaleFont(44, layout, 1), layout),
      letterSpacing: -1.6,
    },
    // Side by side the two amounts are cut short under large text; they stack instead.
    split: {
      flexDirection: layout.isLargeText ? 'column' : 'row',
      columnGap: scaleSpace(10, layout),
      rowGap: scaleSpace(theme.spacing.sm, layout),
    },
    // Inset on the screen's own background, as the design draws them.
    part: {
      flex: layout.isLargeText ? undefined : 1,
      minWidth: 0,
      borderRadius: theme.radius.md,
      paddingVertical: scaleSpace(11, layout),
      paddingHorizontal: scaleSpace(theme.spacing.md, layout),
      rowGap: 4,
      backgroundColor: colors.bg,
    },
    partLabelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: 5,
    },
    partLabel: {
      fontFamily: theme.fonts.semiBold,
      fontSize: scaleFont(theme.fontSizes.caption, layout),
      lineHeight: scaleFont(theme.lineHeights.caption, layout),
      color: colors.muted,
    },
    partValue: {
      fontFamily: theme.fonts.bold,
      fontSize: scaleFont(theme.fontSizes.bodyLg, layout),
      lineHeight: scaleFont(theme.lineHeights.bodyLg, layout),
      letterSpacing: -0.3,
      color: colors.text,
    },
    loading: {
      rowGap: scaleSpace(14, layout),
    },
    netPlaceholder: {
      width: '58%',
      height: 34,
      marginVertical: (capRole('display', scaleFont(44, layout, 1), layout) - 34) / 2,
      borderRadius: 10,
    },
    partValuePlaceholder: {
      width: '62%',
      height: 12,
      marginVertical: (scaleFont(theme.lineHeights.bodyLg, layout) - 12) / 2,
    },
    placeholder: {
      minHeight: 92,
      alignItems: 'center',
      justifyContent: 'center',
      rowGap: scaleSpace(theme.spacing.sm, layout),
    },
    error: {
      fontFamily: theme.fonts.medium,
      fontSize: scaleFont(theme.fontSizes.bodySm, layout),
      color: colors.muted,
    },
    retry: {
      paddingRight: 2,
      fontFamily: theme.fonts.semiBold,
      fontSize: scaleFont(theme.fontSizes.bodySm, layout),
      color: colors.text,
      textDecorationLine: 'underline',
    },
  });

export default createStyles;
