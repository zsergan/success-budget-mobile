import { StyleSheet } from 'react-native';

import type { Layout } from '@shared/layout';
import type { ColorTheme } from '@shared/theme';
import { capRole, scaleFont, scaleSpace, textRole } from '@shared/layout';
import theme from '@shared/theme';

// The title row of the glass header (Transactions.dc.html, tx-rules): a 44 pt row whose 36 pt search chip grows into
// the field of the same height. Its text stops at the headings' cap, as the pinned header must not cover the list.
const ROW_HEIGHT = 44;
export const BUTTON_SIZE = 36;
const FIELD_INSET = (ROW_HEIGHT - BUTTON_SIZE) / 2;
export const ICON_SIZE = 17;
export const FIELD_ICON_LEFT = 11;
export const CANCEL_GAP = 12;
// The field's children are placed inside its border, so the button's icon is centred against it.
export const FIELD_BORDER = 1.5;
const CLEAR_SIZE = 18;

const createStyles = ({ colors }: ColorTheme, layout: Layout) =>
  StyleSheet.create({
    // Grows with the title under large text; the field, laid over it, keeps 4 pt from its edges in both modes.
    row: {
      minHeight: ROW_HEIGHT,
      justifyContent: 'center',
    },
    title: {
      alignSelf: 'flex-start',
      fontFamily: theme.fonts.bold,
      ...textRole('titleMd', layout),
      letterSpacing: -0.5,
      color: colors.text,
    },
    field: {
      position: 'absolute',
      top: FIELD_INSET,
      bottom: FIELD_INSET,
      borderRadius: 13,
      borderWidth: FIELD_BORDER,
      overflow: 'hidden',
    },
    unmeasured: {
      opacity: 0,
    },
    fieldPress: {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
    },
    icon: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      width: ICON_SIZE,
      justifyContent: 'center',
    },
    iconLayer: {
      position: 'absolute',
    },
    inputBox: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      left: FIELD_ICON_LEFT + ICON_SIZE + scaleSpace(theme.spacing.sm, layout),
      right: 9,
      flexDirection: 'row',
      alignItems: 'center',
      gap: scaleSpace(theme.spacing.sm, layout),
    },
    input: {
      flex: 1,
      height: '100%',
      padding: 0,
      fontFamily: theme.fonts.semiBold,
      fontSize: capRole('titleMd', scaleFont(14, layout), layout),
      color: colors.text,
    },
    inputEmpty: {
      fontFamily: theme.fonts.medium,
    },
    clear: {
      width: CLEAR_SIZE,
      height: CLEAR_SIZE,
      borderRadius: CLEAR_SIZE / 2,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.muted,
    },
    cancel: {
      position: 'absolute',
      right: 0,
    },
    cancelText: {
      // Plus Jakarta SemiBold under-measures a hugging label and clips its last glyph (see cde3346).
      paddingRight: 2,
      fontFamily: theme.fonts.semiBold,
      fontSize: capRole('titleMd', scaleFont(15, layout), layout),
      lineHeight: capRole('titleMd', scaleFont(theme.lineHeights.label, layout), layout),
      color: colors.text,
    },
    error: {
      marginTop: scaleSpace(theme.spacing.sm, layout),
      fontFamily: theme.fonts.medium,
      fontSize: capRole('titleMd', scaleFont(theme.fontSizes.caption, layout), layout),
      lineHeight: capRole('titleMd', scaleFont(theme.lineHeights.caption, layout), layout),
      color: colors.danger,
    },
  });

export default createStyles;
