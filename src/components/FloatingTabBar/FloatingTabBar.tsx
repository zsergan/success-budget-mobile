import { Pressable, Platform, Text, View } from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { CommonActions } from '@react-navigation/native';

import GlassSurface from '@components/GlassSurface/GlassSurface';
import useLayout from '@hooks/useLayout';
import useTheme from '@hooks/useTheme';
import useThemedStyles from '@hooks/useThemedStyles';

import createStyles, { ICON_SCALE_CAP, ICON_SIZE, LABEL_SCALE_CAP, SIDE_MARGIN, SIDE_MARGIN_COMPACT } from './style';
import { useTabBarControl } from './TabBarInset';

const labelOf = (options: BottomTabBarProps['descriptors'][string]['options'], routeName: string) =>
  typeof options.tabBarLabel === 'string' ? options.tabBarLabel : (options.title ?? routeName);

// The app's tabs on one floating glass panel. Presses and long presses go through the navigator's events as
// React Navigation's own tab bar sends them, so screens can still prevent a switch or act on a tap of their tab.
const FloatingTabBar = ({ state, descriptors, navigation }: BottomTabBarProps) => {
  const { colors, glass } = useTheme().colorTheme;
  const styles = useThemedStyles(createStyles);
  const { fontScale } = useLayout();
  const { bottom, hasHomeIndicator, reportPanelHeight, blurTarget } = useTabBarControl();
  const side = hasHomeIndicator ? SIDE_MARGIN : SIDE_MARGIN_COMPACT;
  const iconSize = Math.round(ICON_SIZE * Math.min(fontScale, ICON_SCALE_CAP));

  return (
    <View style={[styles.root, { left: side, right: side, bottom }]} pointerEvents="box-none">
      <View style={[styles.shadow, !hasHomeIndicator && styles.shadowCompact]}>
        <GlassSurface
          testID="tab-bar"
          style={[styles.panel, !hasHomeIndicator && styles.panelCompact]}
          tint={glass.panel}
          opaqueColor={colors.elevated}
          blurTarget={blurTarget}
          onLayout={(event) => reportPanelHeight(event.nativeEvent.layout.height)}
        >
          <View role="tablist" style={styles.items}>
            {state.routes.map((route, index) => {
              const { options } = descriptors[route.key];
              const isFocused = index === state.index;
              const label = labelOf(options, route.name);
              const color = isFocused ? colors.text : colors.muted;

              const onPress = () => {
                const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });

                if (!isFocused && !event.defaultPrevented) {
                  navigation.dispatch({ ...CommonActions.navigate(route.name, route.params), target: state.key });
                }
              };

              const onLongPress = () => navigation.emit({ type: 'tabLongPress', target: route.key });

              return (
                <Pressable
                  key={route.key}
                  testID={options.tabBarButtonTestID}
                  style={[styles.item, !hasHomeIndicator && styles.itemCompact, isFocused && styles.itemSelected]}
                  onPress={onPress}
                  onLongPress={onLongPress}
                  // As React Navigation's own tab bar: VoiceOver does not announce a "tab" role.
                  role={Platform.OS === 'ios' ? 'button' : 'tab'}
                  aria-selected={isFocused}
                  accessibilityLabel={
                    options.tabBarAccessibilityLabel ??
                    (Platform.OS === 'ios' ? `${label}, tab, ${index + 1} of ${state.routes.length}` : label)
                  }
                  accessibilityShowsLargeContentViewer
                  accessibilityLargeContentTitle={label}
                >
                  {options.tabBarIcon?.({ focused: isFocused, color, size: iconSize })}

                  <Text
                    style={[styles.label, isFocused && styles.labelSelected]}
                    numberOfLines={1}
                    maxFontSizeMultiplier={LABEL_SCALE_CAP}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </GlassSurface>
      </View>
    </View>
  );
};

export default FloatingTabBar;
