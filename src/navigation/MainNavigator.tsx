import type { ReactElement } from 'react';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';

import { HomeScreen, LimitsScreen, SettingsScreen, TransactionsScreen } from '@screens';
import { FloatingTabBar, Icon, TabBarProvider, TabSceneTarget, TransactionFlowSheet } from '@components';
import { useTheme } from '@hooks';
import { ScreenNames } from '@shared/enums';
import type { MainTabParamList } from '@shared/types';
import StatsNavigator from './StatsNavigator';

const Tab = createBottomTabNavigator<MainTabParamList>();

interface IconProps {
  focused: boolean;
  color: string;
  size: number;
}

const strokeOf = (focused: boolean) => (focused ? 2.3 : 1.9);

const HomeIcon = ({ focused, color, size }: IconProps) => (
  <Icon name="home" size={size} color={color} strokeWidth={strokeOf(focused)} />
);
const LimitsIcon = ({ focused, color, size }: IconProps) => (
  <Icon name="limit" size={size} color={color} strokeWidth={strokeOf(focused)} />
);
const TransactionsIcon = ({ focused, color, size }: IconProps) => (
  <Icon name="list" size={size} color={color} strokeWidth={strokeOf(focused)} />
);
const StatsIcon = ({ focused, color, size }: IconProps) => (
  <Icon name="chart" size={size} color={color} strokeWidth={strokeOf(focused)} />
);
const ProfileIcon = ({ focused, color, size }: IconProps) => (
  <Icon name="user" size={size} color={color} strokeWidth={strokeOf(focused)} />
);

const renderTabBar = (props: BottomTabBarProps) => <FloatingTabBar {...props} />;
const renderSceneLayout = ({ children }: { children: ReactElement }) => <TabSceneTarget>{children}</TabSceneTarget>;

const MainNavigator = () => {
  const { colors } = useTheme().colorTheme;

  return (
    <TabBarProvider>
      <TransactionFlowSheet />

      {/* The panel floats over the tabs' content, which runs to the bottom edge and keeps clear of it on its own. */}
      <Tab.Navigator
        tabBar={renderTabBar}
        screenLayout={renderSceneLayout}
        screenOptions={{ sceneStyle: { backgroundColor: colors.bg } }}
      >
        <Tab.Screen
          name={ScreenNames.HOME_TAB}
          component={HomeScreen}
          options={{ tabBarIcon: HomeIcon, headerShown: false }}
        />

        <Tab.Screen
          name={ScreenNames.TRANSACTIONS_TAB}
          component={TransactionsScreen}
          options={{ tabBarIcon: TransactionsIcon, tabBarLabel: 'History', headerShown: false }}
        />

        <Tab.Screen
          name={ScreenNames.STATS_TAB}
          component={StatsNavigator}
          options={{ tabBarIcon: StatsIcon, headerShown: false }}
        />

        <Tab.Screen
          name={ScreenNames.LIMITS_TAB}
          component={LimitsScreen}
          options={{ tabBarIcon: LimitsIcon, headerShown: false }}
        />

        <Tab.Screen
          name={ScreenNames.SETTINGS_TAB}
          component={SettingsScreen}
          options={{ tabBarIcon: ProfileIcon, tabBarLabel: 'Profile', headerShown: false }}
        />
      </Tab.Navigator>
    </TabBarProvider>
  );
};

export default MainNavigator;
