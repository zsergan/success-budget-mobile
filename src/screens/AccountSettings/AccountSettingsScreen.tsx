import { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { View } from 'react-native';

import { FormLayout, ListGroup, ListRow } from '@components';
import { useLayout } from '@hooks';
import { useGetProfileQuery } from '@redux/state/profile/api';
import { ScreenNames } from '@shared/enums';
import type { RootStackScreenProps } from '@shared/types';
import EditNameSheet from './components/EditNameSheet/EditNameSheet';
import { lastChangedLabel } from './lastChanged';

import createStyles from './style';

type Props = RootStackScreenProps<ScreenNames.ACCOUNT_SETTINGS_SCREEN>;

const AccountSettingsScreen = ({ navigation }: Props) => {
  const styles = createStyles(useLayout());
  const profileQuery = useGetProfileQuery();
  const profile = profileQuery.currentData;
  const [isEditingName, setEditingName] = useState(false);
  // Relative wording is worked out again on every return to the screen, with the profile asked again.
  const [now, setNow] = useState(Date.now);
  const { refetch } = profileQuery;
  useFocusEffect(
    useCallback(() => {
      setNow(Date.now());
      void refetch();
    }, [refetch]),
  );
  const name = profile?.name ?? '';

  return (
    <>
      <FormLayout title="Account settings" isPushed onBackButtonPress={navigation.goBack} action={null}>
        <View style={styles.body}>
          <ListGroup label="Profile details">
            <ListRow
              icon="user"
              label="Name"
              value={name || 'Add your name'}
              valueTone={name ? 'text' : 'muted'}
              disabled={!profile}
              onPress={() => setEditingName(true)}
              accessibilityLabel={`Name: ${name || 'not set'}. Edit`}
            />
            <ListRow icon="mail" label="Email" value={profile?.email ?? '—'} />
          </ListGroup>

          <ListGroup label="Security">
            <ListRow
              icon="lock"
              label="Change password"
              sub={lastChangedLabel(profile?.password_changed_at, now)}
              onPress={() => navigation.navigate(ScreenNames.CHANGE_PASSWORD_SCREEN)}
            />
          </ListGroup>

          <ListGroup>
            <ListRow
              icon="trash"
              label="Delete account"
              danger
              chevron={false}
              onPress={() => navigation.navigate(ScreenNames.DELETE_ACCOUNT_SCREEN)}
            />
          </ListGroup>
        </View>
      </FormLayout>

      <EditNameSheet isVisible={isEditingName} savedName={name} onClose={() => setEditingName(false)} />
    </>
  );
};

export default AccountSettingsScreen;
