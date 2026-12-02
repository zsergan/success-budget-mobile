import type { ReactNode, RefObject } from 'react';
import { useState } from 'react';
import type { View as ViewType } from 'react-native';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GlassSurface } from '@components';
import { useTheme, useThemedStyles } from '@hooks';

import createStyles, { EDGE_BELOW_ROWS, FADE_HEIGHT, ROWS_TOP } from './style';

interface Props {
  children: ReactNode;
  // From the top of the screen to the bottom of the rows: where the dashboard's content starts.
  onRowsHeight: (height: number) => void;
  // Android: the dashboard the header blurs.
  blurTarget?: RefObject<ViewType | null>;
}

// Two rows of 44 pt.
const ESTIMATED_ROWS = 88;

// Home's fixed glass header over the status bar: the dashboard scrolls under it and shows through its fading edge.
const HomeHeader = ({ children, onRowsHeight, blurTarget }: Props) => {
  const { colors, glass } = useTheme().colorTheme;
  const styles = useThemedStyles(createStyles);
  const { top } = useSafeAreaInsets();
  const [rowsHeight, setRowsHeight] = useState(top + ROWS_TOP + ESTIMATED_ROWS);

  return (
    <View testID="home-header" style={[styles.root, { height: rowsHeight + EDGE_BELOW_ROWS }]} pointerEvents="box-none">
      <GlassSurface
        testID="home-header-glass"
        style={StyleSheet.absoluteFill}
        tint={glass.header}
        opaqueColor={colors.bg}
        fade={{ height: FADE_HEIGHT, clearColor: glass.headerClear }}
        blurTarget={blurTarget}
      />

      <View
        style={[styles.rows, { paddingTop: top + ROWS_TOP }]}
        onLayout={(event) => {
          const { height } = event.nativeEvent.layout;
          setRowsHeight(height);
          onRowsHeight(height);
        }}
      >
        {children}
      </View>
    </View>
  );
};

export default HomeHeader;
