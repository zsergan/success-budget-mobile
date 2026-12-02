import { StyleSheet } from 'react-native';

import type { Layout } from '@shared/layout';
import type { ColorTheme } from '@shared/theme';
import { scaleSpace, screenPadding } from '@shared/layout';
import theme from '@shared/theme';

const createStyles = (_theme: ColorTheme, layout: Layout) =>
  StyleSheet.create({
    headerRow: {
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    body: {
      flex: 1,
    },
    content: {
      paddingHorizontal: screenPadding(layout),
    },
    banner: {
      marginTop: scaleSpace(theme.spacing.md, layout),
    },
  });

export default createStyles;
