import { StyleSheet } from 'react-native';

import type { Layout } from '@shared/layout';
import type { ColorTheme } from '@shared/theme';
import { scaleSpace } from '@shared/layout';

const createStyles = (_: ColorTheme, layout: Layout) =>
  StyleSheet.create({
    card: {
      marginTop: scaleSpace(10, layout),
    },
  });

export default createStyles;
