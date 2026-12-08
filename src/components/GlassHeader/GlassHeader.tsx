import type { ReactNode, RefObject } from 'react';
import type { StyleProp, View as ViewType, ViewStyle } from 'react-native';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import GlassSurface from '@components/GlassSurface/GlassSurface';
import useTheme from '@hooks/useTheme';
import useThemedStyles from '@hooks/useThemedStyles';

import createStyles, { EDGE_BELOW_ROWS, FADE_HEIGHT, ROWS_TOP } from './style';

interface Props {
  children: ReactNode;
  // From the top of the screen to the bottom of the rows, as last measured (see useGlassHeader).
  rowsHeight: number;
  onRowsHeight: (height: number) => void;
  // Android: the content the header blurs, which must not contain the header.
  blurTarget?: RefObject<ViewType | null>;
  // Side insets of the rows: Home's controls carry their own, a list screen's rows line up with its content.
  rowsStyle?: StyleProp<ViewStyle>;
  testID?: string;
}

// A tab's fixed glass header over the status bar: its content scrolls under it and shows through its fading edge.
// The screen draws the rows; the header measures them so the content can start below them.
const GlassHeader = ({ children, rowsHeight, onRowsHeight, blurTarget, rowsStyle, testID }: Props) => {
  const { colors, glass } = useTheme().colorTheme;
  const styles = useThemedStyles(createStyles);
  const { top } = useSafeAreaInsets();

  return (
    <View testID={testID} style={[styles.root, { height: rowsHeight + EDGE_BELOW_ROWS }]} pointerEvents="box-none">
      <GlassSurface
        testID={testID && `${testID}-glass`}
        style={StyleSheet.absoluteFill}
        tint={glass.header}
        opaqueColor={colors.bg}
        fade={{ height: FADE_HEIGHT, clearColor: glass.headerClear }}
        blurTarget={blurTarget}
      />

      <View
        testID={testID && `${testID}-rows`}
        style={[styles.rows, rowsStyle, { paddingTop: top + ROWS_TOP }]}
        onLayout={(event) => onRowsHeight(event.nativeEvent.layout.height)}
      >
        {children}
      </View>
    </View>
  );
};

export default GlassHeader;
