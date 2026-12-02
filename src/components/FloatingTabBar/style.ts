import { StyleSheet } from 'react-native';

import type { Layout } from '@shared/layout';
import type { ColorTheme } from '@shared/theme';
import { scaleFont } from '@shared/layout';
import theme from '@shared/theme';

// Home Page and Wallets.dc.html's floating panel; the compact values are for a phone with a home button.
export const SIDE_MARGIN = 14;
export const SIDE_MARGIN_COMPACT = 10;
const RADIUS = 26;
const RADIUS_COMPACT = 22;
const ITEM_RADIUS = 20;
const ITEM_RADIUS_COMPACT = 17;
// Labels grow with the text up to this scale, then the Large Content Viewer shows them on a long press.
export const LABEL_SCALE_CAP = 1.5;
export const ICON_SIZE = 21;
export const ICON_SCALE_CAP = 1.3;

const createStyles = ({ colors, glass }: ColorTheme, layout: Layout) =>
  StyleSheet.create({
    root: {
      position: 'absolute',
    },
    shadow: {
      borderRadius: RADIUS,
      ...glass.shadow,
    },
    shadowCompact: {
      borderRadius: RADIUS_COMPACT,
    },
    panel: {
      borderRadius: RADIUS,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: glass.outline,
    },
    panelCompact: {
      borderRadius: RADIUS_COMPACT,
    },
    items: {
      flexDirection: 'row',
      padding: 5,
      columnGap: 2,
    },
    // The panel is 62 at the default text size: 5 + 8 + icon 21 + 3 + label 12 + 8 + 5.
    item: {
      flex: 1,
      minWidth: 0,
      borderRadius: ITEM_RADIUS,
      paddingVertical: 8,
      alignItems: 'center',
      justifyContent: 'center',
      rowGap: 3,
    },
    itemCompact: {
      borderRadius: ITEM_RADIUS_COMPACT,
      paddingVertical: 5,
    },
    itemSelected: {
      backgroundColor: glass.fill,
    },
    label: {
      fontFamily: theme.fonts.semiBold,
      fontSize: scaleFont(10.5, layout),
      lineHeight: scaleFont(12, layout),
      letterSpacing: layout.fontScale > 1.3 ? -0.2 : 0,
      color: colors.muted,
    },
    labelSelected: {
      fontFamily: theme.fonts.bold,
      color: colors.text,
    },
    sceneTarget: {
      flex: 1,
    },
  });

export default createStyles;
