import { useContext, useEffect, useRef } from 'react';
import { Pressable, ScrollView, Text } from 'react-native';
import { Provider } from 'react-redux';
import { NavigationContainer } from '@react-navigation/native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { ToastProvider, useToastControl } from '@components/Toast';
import { ToastViewContext } from '@components/Toast/ToastProvider';
import useScreenRefresh from '@hooks/useScreenRefresh';
import { createAppStore } from '@redux/Store';

import FloatingTabBar from './FloatingTabBar';
import type { TabBarInset } from './TabBarInset';
import { TabBarProvider, TabSceneTarget, useTabBarInset } from './TabBarInset';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

const refresh = jest.fn();
const tabLongPress = jest.fn();
const seen: { inset?: TabBarInset; toastTabBarHeight?: number | null } = {};

const HomeScreen = () => {
  const scrollRef = useRef<ScrollView>(null);
  const screenRefresh = useScreenRefresh({ scrollRef, refresh });
  const inset = useTabBarInset();
  const { reportRoute } = useToastControl();
  const { tabBarHeight } = useContext(ToastViewContext);
  useEffect(() => reportRoute(['Home'], true), [reportRoute]);
  useEffect(() => {
    seen.inset = inset;
    seen.toastTabBarHeight = tabBarHeight;
  });

  return (
    <ScrollView ref={scrollRef} {...screenRefresh}>
      <Text>Home content</Text>
    </ScrollView>
  );
};

const HistoryScreen = () => <Text>History content</Text>;
const LockedScreen = () => <Text>Locked content</Text>;

const StatsOverview = ({ navigation }: { navigation: { navigate: (name: string) => void } }) => (
  <Pressable onPress={() => navigation.navigate('StatsRows')}>
    <Text>Open rows</Text>
  </Pressable>
);
const StatsRows = () => <Text>Stats rows</Text>;

const StatsStack = () => (
  <Stack.Navigator screenOptions={{ headerShown: false }}>
    <Stack.Screen name="StatsOverview" component={StatsOverview} />
    <Stack.Screen name="StatsRows" component={StatsRows} />
  </Stack.Navigator>
);

const renderTabBar = (props: BottomTabBarProps) => <FloatingTabBar {...props} />;

const renderTabs = (bottomInset = 34) =>
  render(
    <Provider store={createAppStore()}>
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 393, height: 852 },
          insets: { top: 59, right: 0, bottom: bottomInset, left: 0 },
        }}
      >
        <ToastProvider>
          <NavigationContainer>
            <TabBarProvider>
              <Tab.Navigator
                tabBar={renderTabBar}
                screenLayout={({ children }) => <TabSceneTarget>{children}</TabSceneTarget>}
                screenOptions={{ headerShown: false }}
              >
                <Tab.Screen name="Home" component={HomeScreen} />
                <Tab.Screen name="History" component={HistoryScreen} />
                <Tab.Screen name="Stats" component={StatsStack} listeners={{ tabLongPress }} />
                <Tab.Screen
                  name="Locked"
                  component={LockedScreen}
                  listeners={{ tabPress: (event) => event.preventDefault() }}
                />
              </Tab.Navigator>
            </TabBarProvider>
          </NavigationContainer>
        </ToastProvider>
      </SafeAreaProvider>
    </Provider>,
  );

const tab = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name}, tab`) });
const nextFrame = () => act(() => new Promise((resolve) => requestAnimationFrame(resolve)));
const layOutPanel = (height: number) =>
  fireEvent(screen.getByTestId('tab-bar'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 365, height } } });

beforeEach(() => {
  refresh.mockReset();
  tabLongPress.mockReset();
  seen.inset = undefined;
  seen.toastTabBarHeight = undefined;
});

it('shows every tab with its label and marks the focused one', () => {
  renderTabs();

  expect(screen.getAllByRole('button', { name: /, tab, / })).toHaveLength(4);
  expect(screen.getByText('History')).toBeOnTheScreen();
  expect(tab('Home')).toBeSelected();
  expect(tab('History')).not.toBeSelected();
});

it('switches on a press, but not when a listener prevents it', () => {
  renderTabs();

  fireEvent.press(tab('History'));
  expect(screen.getByText('History content')).toBeOnTheScreen();
  expect(tab('History')).toBeSelected();

  fireEvent.press(tab('Locked'));
  expect(tab('History')).toBeSelected();
  expect(screen.queryByText('Locked content')).toBeNull();
});

it('sends a long press to its tab', () => {
  renderTabs();

  fireEvent(tab('Stats'), 'longPress');

  expect(tabLongPress).toHaveBeenCalledTimes(1);
  expect(tab('Home')).toBeSelected();
});

it('refreshes the shown tab on a tap of it at the top', async () => {
  renderTabs();

  fireEvent.press(tab('Home'));
  await nextFrame();

  expect(refresh).toHaveBeenCalledTimes(1);
});

it('takes a screen pushed in the Stats stack back to its first one on a tap of the tab', async () => {
  renderTabs();

  fireEvent.press(tab('Stats'));
  fireEvent.press(screen.getByText('Open rows'));
  expect(screen.getByText('Stats rows')).toBeOnTheScreen();

  fireEvent.press(tab('Stats'));
  await nextFrame();

  expect(screen.queryByText('Stats rows')).toBeNull();
  expect(screen.getByText('Open rows')).toBeOnTheScreen();
});

it('gives the tabs the panel’s measured height and its top’s distance from the bottom', () => {
  renderTabs();
  expect(seen.inset).toEqual({ panelHeight: 62, obstruction: 86 });
  expect(seen.toastTabBarHeight).toBeNull();

  // Larger text makes the panel taller.
  layOutPanel(74);

  expect(seen.inset).toEqual({ panelHeight: 74, obstruction: 98 });
  expect(seen.toastTabBarHeight).toBe(98);
});

it('sits closer to the edge on a phone without a home indicator', () => {
  renderTabs(0);

  expect(seen.inset).toEqual({ panelHeight: 56, obstruction: 64 });

  layOutPanel(58);

  expect(seen.inset?.obstruction).toBe(66);
  expect(seen.toastTabBarHeight).toBe(66);
});
