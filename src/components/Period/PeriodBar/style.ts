import { StyleSheet } from 'react-native';

import type { Layout } from '@shared/layout';
import type { ColorTheme } from '@shared/theme';
import { capRole, fitHeight, scaleFont } from '@shared/layout';
import theme from '@shared/theme';

// Rows of the glass header (Stats.dc.html, ST-RULE-HEADER): the range field and Reset are 36 pt fills and the presets
// 32 pt fills, each in a 44 pt row; a selected preset is solid text colour. The text stops at the headings' cap, as
// the pinned header must not cover the report.
const TARGET = 44;
export const RANGE_FILL = 36;
export const PRESET_FILL = 32;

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
    presetTarget: {
      minHeight: TARGET,
      justifyContent: 'center',
    },
    presetChip: {
      ...fitHeight(PRESET_FILL, size(theme.lineHeights.caption)),
      paddingHorizontal: 14,
      borderRadius: 11,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: glass.chip,
    },
    presetChipActive: {
      backgroundColor: colors.text,
    },
    presetText: {
      fontFamily: theme.fonts.bold,
      fontSize: size(12.5),
      lineHeight: size(theme.lineHeights.caption),
      letterSpacing: 0.1,
      color: colors.text,
    },
    presetTextActive: {
      color: colors.bg,
    },
  });
};

export default createStyles;
