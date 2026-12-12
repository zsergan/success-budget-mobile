import { StyleSheet } from 'react-native';

import type { Layout } from '@shared/layout';
import type { ColorTheme } from '@shared/theme';
import { capRole, fitHeight, scaleFont } from '@shared/layout';
import theme from '@shared/theme';

// Rows of the glass header (Stats.dc.html, ST-RULE-HEADER): the range field and Reset are 36 pt fills in a 44 pt row,
// over the preset choice chips. The text stops at the headings' cap, as the pinned header must not cover the report.
const TARGET = 44;
export const RANGE_FILL = 36;

const createStyles = ({ colors, glass }: ColorTheme, layout: Layout) => {
  const size = (value: number) => capRole('titleMd', scaleFont(value, layout), layout);

  return StyleSheet.create({
    rangeRow: {
      minHeight: TARGET,
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: 8,
    },
    rangeButton: {
      flex: 1,
      ...fitHeight(RANGE_FILL, size(theme.lineHeights.label)),
      borderRadius: 12,
      paddingHorizontal: 12,
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: 9,
      backgroundColor: glass.chip,
    },
    rangeLabel: {
      flex: 1,
      fontFamily: theme.fonts.bold,
      fontSize: size(theme.fontSizes.label),
      lineHeight: size(theme.lineHeights.label),
      letterSpacing: -0.1,
      color: colors.text,
    },
    resetChip: {
      ...fitHeight(RANGE_FILL, size(theme.lineHeights.bodySm)),
      paddingHorizontal: 12,
      borderRadius: 12,
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: 6,
      backgroundColor: glass.chip,
    },
    // Plus Jakarta Sans under-measures its own width and clips the last glyph (see cde3346).
    resetText: {
      paddingRight: 2,
      fontFamily: theme.fonts.bold,
      fontSize: size(theme.fontSizes.bodySm),
      lineHeight: size(theme.lineHeights.bodySm),
      color: colors.text,
    },
    // Wraps instead of running off the screen under large text.
    presetsRow: {
      minHeight: TARGET,
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      columnGap: 8,
    },
  });
};

export default createStyles;
