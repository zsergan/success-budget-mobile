import { StyleSheet } from 'react-native';

import type { Layout } from '@shared/layout';
import type { ColorTheme } from '@shared/theme';
import { scaleSpace } from '@shared/layout';
import theme from '@shared/theme';

// The gaps of a loaded day: 18 pt above its header, 8 pt from the header to its card.
const createStyles = (_colorTheme: ColorTheme, layout: Layout) =>
  StyleSheet.create({
    header: {
      minHeight: 24,
      justifyContent: 'center',
      marginTop: scaleSpace(18, layout),
      marginBottom: scaleSpace(theme.spacing.sm, layout),
    },
    headerBar: {
      width: '40%',
      height: 14,
      borderRadius: 5,
    },
    card: {
      width: '100%',
      borderRadius: 20,
    },
  });

export default createStyles;
