import { StyleSheet } from 'react-native';

import type { Layout } from '@shared/layout';
import type { ColorTheme } from '@shared/theme';
import { scaleFont, scaleSpace, screenPadding } from '@shared/layout';
import theme from '@shared/theme';

export const FOOTER_TOP = 14;

const createStyles = ({ colors }: ColorTheme, layout: Layout) =>
  StyleSheet.create({
    preview: {
      borderRadius: theme.radius.lg - 2,
      padding: scaleSpace(theme.spacing.md, layout) + 2,
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: scaleSpace(theme.spacing.md, layout) + 2,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.hairline,
    },
    previewText: {
      flex: 1,
      minWidth: 0,
      rowGap: scaleSpace(4, layout),
    },
    previewName: {
      fontFamily: theme.fonts.semiBold,
      fontSize: scaleFont(theme.fontSizes.bodyLg, layout) + 2,
      letterSpacing: -0.2,
      color: colors.text,
    },
    previewSub: {
      fontFamily: theme.fonts.medium,
      fontSize: scaleFont(theme.fontSizes.caption, layout),
      color: colors.muted,
    },
    container: {
      paddingHorizontal: screenPadding(layout),
      paddingTop: scaleSpace(theme.spacing.sm, layout),
      paddingBottom: scaleSpace(theme.spacing.xl, layout),
      rowGap: scaleSpace(18, layout),
    },
    section: {
      rowGap: scaleSpace(theme.spacing.sm, layout) - 1,
    },
    sectionLabel: {
      fontFamily: theme.fonts.semiBold,
      fontSize: scaleFont(theme.fontSizes.caption, layout),
      lineHeight: scaleFont(theme.lineHeights.caption, layout),
      color: colors.muted,
    },
    sectionLabelRow: {
      flexDirection: 'row',
      alignItems: 'baseline',
      justifyContent: 'space-between',
      columnGap: scaleSpace(theme.spacing.md, layout),
    },
    colorName: {
      flexShrink: 1,
      fontFamily: theme.fonts.semiBold,
      fontSize: scaleFont(theme.fontSizes.caption, layout),
      lineHeight: scaleFont(theme.lineHeights.caption, layout),
      color: colors.text,
    },
    nameField: {
      minHeight: 52,
      borderRadius: theme.radius.md,
      paddingHorizontal: scaleSpace(theme.spacing.lg, layout),
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.hairline,
    },
    nameFieldFocused: {
      borderWidth: 1.5,
      borderColor: colors.accent,
    },
    nameInput: {
      flex: 1,
      fontFamily: theme.fonts.semiBold,
      fontSize: scaleFont(theme.fontSizes.bodyLg, layout),
      color: colors.text,
      padding: 0,
    },
    nameFieldError: {
      borderColor: colors.danger,
    },
    nameError: {
      marginTop: scaleSpace(theme.spacing.xs, layout) + 2,
      fontFamily: theme.fonts.medium,
      fontSize: scaleFont(theme.fontSizes.caption, layout),
      lineHeight: scaleFont(theme.lineHeights.caption, layout),
      color: colors.danger,
    },
    nameCount: {
      fontFamily: theme.fonts.semiBold,
      fontSize: scaleFont(theme.fontSizes.micro, layout),
      color: colors.muted,
    },
    typeHint: {
      marginTop: 2,
      flexDirection: 'row',
      alignItems: 'flex-start',
      columnGap: scaleSpace(8, layout),
    },
    typeHintText: {
      flex: 1,
      fontFamily: theme.fonts.medium,
      fontSize: scaleFont(theme.fontSizes.caption, layout),
      lineHeight: scaleFont(theme.lineHeights.caption, layout),
      color: colors.muted,
    },
    lockedLabelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: scaleSpace(7, layout),
    },
    lockedBadge: {
      minHeight: 17,
      paddingHorizontal: scaleSpace(6, layout),
      borderRadius: 5,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.track,
    },
    lockedBadgeText: {
      fontFamily: theme.fonts.semiBold,
      fontSize: scaleFont(9, layout),
      letterSpacing: 0.6,
      color: colors.muted,
    },
    lockedBox: {
      minHeight: 52,
      borderRadius: theme.radius.md,
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: scaleSpace(11, layout),
      paddingHorizontal: scaleSpace(theme.spacing.lg, layout),
      backgroundColor: colors.track,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: colors.hairline,
    },
    lockedBoxText: {
      flex: 1,
      fontFamily: theme.fonts.semiBold,
      fontSize: scaleFont(theme.fontSizes.bodyLg, layout),
      color: colors.muted,
    },
    iconNote: {
      fontFamily: theme.fonts.semiBold,
      fontSize: scaleFont(theme.fontSizes.micro, layout),
      color: colors.muted,
    },
    deleteButton: {
      minHeight: 50,
      borderRadius: theme.radius.md,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      columnGap: scaleSpace(8, layout),
      backgroundColor: colors.tDanger,
    },
    deleteButtonText: {
      fontFamily: theme.fonts.semiBold,
      fontSize: scaleFont(theme.fontSizes.bodyLg, layout) - 1,
      color: colors.danger,
    },
    // Categories.dc.html → 2: the primary action stays pinned at the bottom, 14 pt below the fields' edge.
    footer: {
      paddingTop: FOOTER_TOP,
      paddingHorizontal: screenPadding(layout),
      rowGap: scaleSpace(theme.spacing.sm, layout),
      backgroundColor: colors.bg,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.hairline,
    },
    saveButton: {
      minHeight: 52,
      borderRadius: theme.radius.md,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.accent,
    },
    saveButtonDisabled: {
      backgroundColor: colors.track,
    },
    saveButtonText: {
      fontFamily: theme.fonts.semiBold,
      fontSize: scaleFont(theme.fontSizes.bodyLg, layout),
      color: colors.onAccent,
    },
    saveButtonTextDisabled: {
      color: colors.muted,
    },
  });

export default createStyles;
