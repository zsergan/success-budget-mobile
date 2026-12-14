import type { ReactNode } from 'react';
import { createContext, useContext, useRef } from 'react';
import type { StyleProp, View, ViewStyle } from 'react-native';
import { Platform } from 'react-native';
import { BlurTargetView } from 'expo-blur';
import type { Edge } from 'react-native-safe-area-context';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import useGlassHeader from '@components/GlassHeader/useGlassHeader';
import type { PushedHeaderProps } from '@components/PushedHeader/PushedHeader';
import PushedHeader from '@components/PushedHeader/PushedHeader';
import { ESTIMATED_ROWS } from '@components/PushedHeader/style';
import StatusBarBlur from '@components/StatusBarBlur/StatusBarBlur';

import styles from './style';

interface Props {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  // Defaults to all 4 edges. A tab's screen passes ['top','left','right']: it runs under the floating tab panel and
  // pads its scroll content by useTabBarInset(), which already counts the bottom inset.
  edges?: Edge[];
  // The screen's scroll view must pad its content by useScreenTopInset() so it starts below the status bar.
  blurredStatusBar?: boolean;
  // A screen pushed over a tab: the pinned header covers the status bar, and useScreenTopInset() clears it.
  header?: PushedHeaderProps;
}

const ALL_EDGES: Edge[] = ['top', 'right', 'bottom', 'left'];

const ScreenTopInsetContext = createContext(0);

export const useScreenTopInset = () => useContext(ScreenTopInsetContext);

const ScreenFrame = ({ children, style, edges = ALL_EDGES, blurredStatusBar, header }: Props) => {
  const { top } = useSafeAreaInsets();
  const pushed = useGlassHeader(ESTIMATED_ROWS + (header?.accessoryEstimate ?? 0));
  const isTopCovered = !!header || blurredStatusBar;
  const topInset = header ? pushed.rowsHeight : blurredStatusBar ? top : 0;
  const contentRef = useRef<View>(null);
  const content = <ScreenTopInsetContext.Provider value={topInset}>{children}</ScreenTopInsetContext.Provider>;

  return (
    <SafeAreaView
      testID="screen-frame"
      style={[styles.root, style]}
      edges={isTopCovered ? edges.filter((edge) => edge !== 'top') : edges}
    >
      {header && Platform.OS === 'android' ? (
        // Android blurs only what is inside a target; the header must stay outside it.
        <BlurTargetView ref={contentRef} testID="screen-content" style={styles.content}>
          {content}
        </BlurTargetView>
      ) : (
        content
      )}

      {header ? (
        <PushedHeader
          {...header}
          rowsHeight={pushed.rowsHeight}
          onRowsHeight={pushed.onRowsHeight}
          blurTarget={contentRef}
        />
      ) : (
        blurredStatusBar && <StatusBarBlur />
      )}
    </SafeAreaView>
  );
};

export default ScreenFrame;
