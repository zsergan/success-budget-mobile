import { useState } from 'react';
import { View } from 'react-native';

import { FormLayout, ListGroup, ListRow } from '@components';
import { useLayout } from '@hooks';
import { useGetProfileQuery } from '@redux/state/profile/api';
import type { ScreenNames } from '@shared/enums';
import type { RootStackScreenProps } from '@shared/types';
import EditNameSheet from './components/EditNameSheet/EditNameSheet';

import createStyles from './style';

type Props = RootStackScreenProps<ScreenNames.ACCOUNT_SETTINGS_SCREEN>;

const AccountSettingsScreen = ({ navigation }: Props) => {
  const styles = createStyles(useLayout());
  const profile = useGetProfileQuery().currentData;
  const [isEditingName, setEditingName] = useState(false);
  const name = profile?.name ?? '';

  return (
    <>
      <FormLayout title="Account settings" onBackButtonPress={navigation.goBack} action={null}>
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
        </View>
      </FormLayout>

      <EditNameSheet isVisible={isEditingName} savedName={name} onClose={() => setEditingName(false)} />
    </>
  );
};

export default AccountSettingsScreen;
