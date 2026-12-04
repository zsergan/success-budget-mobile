import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';

import { ListGroup, ListRow, RootLayout, useTabBarInset } from '@components';
import { useThemedStyles } from '@hooks';
import { useAppDispatch, useSpaceArg } from '@redux/hooks';
import { logoutMe } from '@redux/state/auth/thunks';
import { useGetCategoriesQuery } from '@redux/state/category/api';
import { useGetProfileQuery } from '@redux/state/profile/api';
import { useGetSpacesQuery } from '@redux/state/space/api';
import { ScreenNames } from '@shared/enums';
import type { MainTabScreenProps } from '@shared/types';

import { appVersionLine } from './appVersionLine';
import AppearanceSection from './components/AppearanceSection/AppearanceSection';
import CurrentSpaceSection from './components/CurrentSpaceSection/CurrentSpaceSection';
import IdentityCard from './components/IdentityCard/IdentityCard';
import LogoutDialog from './components/LogoutDialog/LogoutDialog';
import SpacesSection from './components/SpacesSection/SpacesSection';

import createStyles from './style';

type Props = MainTabScreenProps<ScreenNames.SETTINGS_TAB>;

const SettingsScreen = ({ navigation }: Props) => {
  const dispatch = useAppDispatch();
  const styles = useThemedStyles(createStyles);
  const versionLine = useMemo(() => appVersionLine(), []);

  const categoriesQuery = useGetCategoriesQuery(useSpaceArg());
  const profileQuery = useGetProfileQuery();
  const { obstruction } = useTabBarInset();
  const spacesQuery = useGetSpacesQuery();
  const queries = [categoriesQuery, profileQuery, spacesQuery];
  const refresh = () => queries.forEach((query) => !query.isUninitialized && query.refetch());

  const [isLogoutConfirmVisible, setIsLogoutConfirmVisible] = useState(false);

  const handleConfirmLogout = () => {
    setIsLogoutConfirmVisible(false);
    dispatch(logoutMe());
  };

  return (
    <RootLayout
      style={styles.root}
      edges={['top', 'left', 'right']}
      scrollable
      blurredStatusBar
      refresh={refresh}
      isRefreshing={queries.some((query) => query.isFetching)}
      // The version line scrolls clear of the floating tab panel.
      contentContainerStyle={{ paddingBottom: obstruction }}
    >
      <Text style={styles.title} accessibilityRole="header">
        Profile
      </Text>

      <View style={styles.content}>
        <IdentityCard onManage={() => navigation.navigate(ScreenNames.ACCOUNT_SETTINGS_SCREEN)} />

        <AppearanceSection />

        <CurrentSpaceSection
          onOpenMembers={() => navigation.navigate(ScreenNames.MEMBERS_SCREEN)}
          onOpenCategories={() => navigation.navigate(ScreenNames.CATEGORIES_SCREEN)}
        />

        <SpacesSection
          onCreate={() => navigation.navigate(ScreenNames.CREATE_SPACE_SCREEN)}
          onJoin={() => navigation.navigate(ScreenNames.ACCEPT_INVITE_SCREEN)}
        />

        <ListGroup style={styles.logout}>
          <ListRow
            icon="logout"
            label="Log out"
            danger
            chevron={false}
            onPress={() => setIsLogoutConfirmVisible(true)}
          />
        </ListGroup>

        <Text style={styles.version}>{versionLine}</Text>
      </View>

      <LogoutDialog
        isVisible={isLogoutConfirmVisible}
        onClose={() => setIsLogoutConfirmVisible(false)}
        onConfirm={handleConfirmLogout}
      />
    </RootLayout>
  );
};

export default SettingsScreen;
