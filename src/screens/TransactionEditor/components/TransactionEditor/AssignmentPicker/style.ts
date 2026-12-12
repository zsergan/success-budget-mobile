import { StyleSheet } from 'react-native';

import type { Layout } from '@shared/layout';
import type { ColorTheme } from '@shared/theme';
import { scaleFont, scaleSpace } from '@shared/layout';
import theme from '@shared/theme';
import { sectionLabel, sectionNote } from '../sectionStyle';

const createStyles = ({ colors }: ColorTheme, layout: Layout) =>
  StyleSheet.create({
    section: {
      rowGap: scaleSpace(10, layout),
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      columnGap: scaleSpace(theme.spacing.md, layout),
    },
    label: sectionLabel(colors),
    author: {
      flexShrink: 1,
      fontFamily: theme.fonts.semiBold,
      fontSize: scaleFont(theme.fontSizes.caption, layout),
      lineHeight: scaleFont(theme.lineHeights.caption, layout),
      color: colors.muted,
    },
    // Chips wrap onto new lines, so every choice is in view without scrolling sideways. Each 40-pt pill sits in a
    // 44-pt target, so the rows keep 8 pt between pills.
    chips: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      columnGap: scaleSpace(theme.spacing.sm, layout),
      rowGap: scaleSpace(theme.spacing.xs, layout),
    },
    expanded: {
      maxHeight: 220,
    },
    chip: {
      maxWidth: 200,
    },
    // Plus Jakarta Sans under-measures its own width and clips the last glyph (see cde3346).
    compactLabel: {
      paddingRight: 2,
      fontFamily: theme.fonts.bold,
      fontSize: scaleFont(theme.fontSizes.bodySm, layout),
      color: colors.text,
    },
    ghostRow: {
      minHeight: 44,
      alignItems: 'center',
      flexDirection: 'row',
      columnGap: scaleSpace(theme.spacing.sm, layout),
    },
    ghostChip: {
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.track,
    },
    compact: {
      minHeight: 56,
      borderRadius: scaleSpace(theme.spacing.lg, layout),
      paddingHorizontal: scaleSpace(theme.spacing.md, layout),
      paddingVertical: scaleSpace(theme.spacing.sm, layout),
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: scaleSpace(theme.spacing.md, layout),
      borderWidth: 1,
      borderColor: colors.hairline,
    },
    compactTexts: {
      flex: 1,
      minWidth: 0,
      rowGap: 2,
    },
    compactHint: {
      fontFamily: theme.fonts.medium,
      fontSize: scaleFont(theme.fontSizes.caption, layout),
      lineHeight: scaleFont(theme.lineHeights.caption, layout),
      color: colors.muted,
    },
    spelled: {
      fontFamily: theme.fonts.semiBold,
      fontSize: scaleFont(theme.fontSizes.caption, layout),
      lineHeight: scaleFont(theme.lineHeights.caption, layout),
      color: colors.text,
    },
    noteRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      columnGap: scaleSpace(theme.spacing.sm, layout),
    },
    note: sectionNote(colors),
    errorText: {
      color: colors.danger,
    },
  });

export default createStyles;
