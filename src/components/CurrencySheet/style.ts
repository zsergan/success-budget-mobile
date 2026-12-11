import { StyleSheet } from 'react-native';

import type { Layout } from '@shared/layout';
import type { ColorTheme } from '@shared/theme';
import { scaleFont, scaleSpace, screenPadding, textRole } from '@shared/layout';
import theme from '@shared/theme';
import { hexToRgba } from '@shared/utils';

const CARD_RADIUS = theme.radius.lg;

const createStyles = ({ colors }: ColorTheme, layout: Layout) =>
  StyleSheet.create({
    // The sheet's container centres its content; the list takes the full width.
    root: {
      flex: 1,
      alignSelf: 'stretch',
      rowGap: scaleSpace(theme.spacing.md, layout),
      paddingTop: scaleSpace(theme.spacing.sm, layout),
    },
    header: {
      paddingHorizontal: screenPadding(layout),
      rowGap: scaleSpace(theme.spacing.xs, layout),
    },
    back: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      columnGap: 4,
      marginBottom: scaleSpace(theme.spacing.xs, layout),
    },
    backText: {
      ...textRole('label', layout),
      fontFamily: theme.fonts.semiBold,
      color: colors.text,
    },
    title: {
      fontFamily: theme.fonts.bold,
      ...textRole('titleSm', layout),
      letterSpacing: theme.letterSpacing.titleSm,
      color: colors.text,
    },
    description: {
      ...textRole('bodySm', layout),
      fontFamily: theme.fonts.medium,
      color: colors.muted,
    },
    searchBlock: {
      paddingHorizontal: screenPadding(layout),
      rowGap: scaleSpace(6, layout),
    },
    search: {
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: scaleSpace(theme.spacing.sm, layout),
      paddingHorizontal: scaleSpace(theme.spacing.md, layout),
      borderRadius: theme.radius.md,
      backgroundColor: colors.track,
    },
    searchActive: {
      borderWidth: 1.5,
      borderColor: colors.text,
      backgroundColor: colors.surface,
    },
    searchInput: {
      flex: 1,
      paddingVertical: scaleSpace(theme.spacing.sm, layout),
      fontFamily: theme.fonts.medium,
      fontSize: scaleFont(theme.fontSizes.bodyLg, layout),
      color: colors.text,
    },
    hint: {
      ...textRole('caption', layout),
      fontFamily: theme.fonts.medium,
      paddingLeft: 2,
      color: colors.muted,
    },
    list: {
      paddingHorizontal: screenPadding(layout),
      paddingBottom: scaleSpace(theme.spacing.lg, layout),
    },
    groupLabel: {
      ...textRole('caption', layout),
      fontFamily: theme.fonts.semiBold,
      letterSpacing: 0.7,
      textTransform: 'uppercase',
      paddingLeft: scaleSpace(theme.spacing.xs, layout),
      marginTop: scaleSpace(theme.spacing.md, layout),
      marginBottom: scaleSpace(theme.spacing.sm, layout),
      color: colors.muted,
    },
    row: {
      minHeight: 56,
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: scaleSpace(theme.spacing.md, layout),
      paddingHorizontal: scaleSpace(theme.spacing.lg, layout),
      paddingVertical: scaleSpace(theme.spacing.sm + 2, layout),
    },
    browseRow: {
      marginTop: scaleSpace(theme.spacing.sm, layout),
      paddingHorizontal: scaleSpace(theme.spacing.xs, layout),
    },
    // A group's rows read as one card: hairlines between them, rounded at its ends.
    cardRow: {
      backgroundColor: colors.surface,
      borderColor: colors.hairline,
      borderLeftWidth: 1,
      borderRightWidth: 1,
      borderTopWidth: 1,
    },
    only: {
      borderBottomWidth: 1,
      borderRadius: CARD_RADIUS,
    },
    first: {
      borderTopLeftRadius: CARD_RADIUS,
      borderTopRightRadius: CARD_RADIUS,
    },
    middle: {},
    last: {
      borderBottomWidth: 1,
      borderBottomLeftRadius: CARD_RADIUS,
      borderBottomRightRadius: CARD_RADIUS,
    },
    symbolBox: {
      width: 36,
      height: 36,
      borderRadius: 11,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 3,
      backgroundColor: colors.track,
    },
    symbolBoxSelected: {
      backgroundColor: hexToRgba(colors.accent, 0.28),
    },
    symbol: {
      fontFamily: theme.fonts.semiBold,
      fontSize: scaleFont(theme.fontSizes.bodyLg, layout),
      color: colors.text,
    },
    symbolSelected: {
      color: colors.accentText,
    },
    rowText: {
      flex: 1,
      minWidth: 0,
      rowGap: 1,
    },
    code: {
      ...textRole('label', layout),
      fontFamily: theme.fonts.semiBold,
      color: colors.text,
    },
    name: {
      ...textRole('caption', layout),
      fontFamily: theme.fonts.medium,
      color: colors.muted,
    },
    mark: {
      ...textRole('caption', layout),
      fontFamily: theme.fonts.semiBold,
      color: colors.muted,
    },
    message: {
      alignItems: 'center',
      rowGap: scaleSpace(theme.spacing.sm, layout),
      paddingVertical: scaleSpace(theme.spacing.xxl, layout),
      paddingHorizontal: scaleSpace(theme.spacing.lg, layout),
    },
    messageTitle: {
      ...textRole('label', layout),
      textAlign: 'center',
      fontFamily: theme.fonts.semiBold,
      color: colors.text,
    },
    messageText: {
      ...textRole('bodySm', layout),
      textAlign: 'center',
      fontFamily: theme.fonts.medium,
      color: colors.muted,
    },
    messageButton: {
      marginTop: scaleSpace(theme.spacing.sm, layout),
      alignSelf: 'stretch',
    },
  });

export default createStyles;
