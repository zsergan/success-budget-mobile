import type { ReactNode, RefObject } from 'react';
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { View as ViewType } from 'react-native';
import { Platform } from 'react-native';
import { BlurTargetView } from 'expo-blur';
import { useIsFocused } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useToastControl } from '@components/Toast/ToastProvider';
import useThemedStyles from '@hooks/useThemedStyles';

import createStyles from './style';

// Home Page and Wallets.dc.html: 62 pt on a phone with a home indicator, 56 on one with a home button, at the default
// text size; it grows with the text.
const PANEL_HEIGHT = 62;
const PANEL_HEIGHT_COMPACT = 56;
const HOME_INDICATOR_GAP = 24;
const BARE_GAP = 8;

export interface TabBarInset {
  // The panel's own height, measured.
  panelHeight: number;
  // From the bottom of the screen to the panel's top: what content, floating buttons and toasts stay above.
  obstruction: number;
}

interface TabBarControl {
  // From the bottom of the screen to the panel's lower edge.
  bottom: number;
  hasHomeIndicator: boolean;
  reportPanelHeight: (height: number) => void;
  // Android: the focused tab's content, which the panel blurs.
  blurTarget: RefObject<ViewType | null> | undefined;
  setBlurTarget: (target: RefObject<ViewType | null>) => void;
}

const NO_TAB_BAR: TabBarInset = { panelHeight: 0, obstruction: 0 };

const TabBarInsetContext = createContext<TabBarInset>(NO_TAB_BAR);
const TabBarControlContext = createContext<TabBarControl | null>(null);

// iOS draws the panel over the home indicator's inset, clear of the indicator; Android's navigation bar takes touches,
// so the panel stays above all of it.
const panelBottom = (bottomInset: number) =>
  Platform.OS === 'ios' ? (bottomInset > 0 ? HOME_INDICATOR_GAP : BARE_GAP) : bottomInset + BARE_GAP;

// Zero outside the tab navigator, so a screen pushed over the tabs keeps its own bottom edge.
export const useTabBarInset = () => useContext(TabBarInsetContext);

export const useTabBarControl = () => {
  const control = useContext(TabBarControlContext);
  if (!control) throw new Error('The tab bar is rendered outside TabBarProvider');

  return control;
};

export const TabBarProvider = ({ children }: { children: ReactNode }) => {
  const { bottom: bottomInset } = useSafeAreaInsets();
  const { reportTabBarHeight } = useToastControl();
  const [measuredHeight, setMeasuredHeight] = useState<number | null>(null);
  const [blurTarget, setBlurTarget] = useState<RefObject<ViewType | null>>();

  const hasHomeIndicator = bottomInset > 0;
  const bottom = panelBottom(bottomInset);
  const panelHeight = measuredHeight ?? (hasHomeIndicator ? PANEL_HEIGHT : PANEL_HEIGHT_COMPACT);
  const obstruction = bottom + panelHeight;

  useEffect(() => {
    if (measuredHeight !== null) reportTabBarHeight(obstruction);
  }, [measuredHeight, obstruction, reportTabBarHeight]);

  const inset = useMemo(() => ({ panelHeight, obstruction }), [panelHeight, obstruction]);
  const control = useMemo(
    () => ({ bottom, hasHomeIndicator, reportPanelHeight: setMeasuredHeight, blurTarget, setBlurTarget }),
    [bottom, hasHomeIndicator, blurTarget],
  );

  return (
    <TabBarControlContext.Provider value={control}>
      <TabBarInsetContext.Provider value={inset}>{children}</TabBarInsetContext.Provider>
    </TabBarControlContext.Provider>
  );
};

// A tab's content as the panel's blur source on Android, the only platform that needs one.
export const TabSceneTarget = ({ children }: { children: ReactNode }) => {
  const ref = useRef<ViewType>(null);
  const isFocused = useIsFocused();
  const { setBlurTarget } = useTabBarControl();
  const styles = useThemedStyles(createStyles);

  useEffect(() => {
    if (isFocused) setBlurTarget(ref);
  }, [isFocused, setBlurTarget]);

  if (Platform.OS !== 'android') return children;

  return (
    <BlurTargetView ref={ref} style={styles.sceneTarget}>
      {children}
    </BlurTargetView>
  );
};
