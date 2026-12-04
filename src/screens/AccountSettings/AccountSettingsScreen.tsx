import { View } from 'react-native';

import { FormLayout, ListGroup, ListRow } from '@components';
import { useLayout } from '@hooks';
import { useGetProfileQuery } from '@redux/state/profile/api';
import type { ScreenNames } from '@shared/enums';
import type { RootStackScreenProps } from '@shared/types';

import createStyles from './style';

type Props = RootStackScreenProps<ScreenNames.ACCOUNT_SETTINGS_SCREEN>;

const AccountSettingsScreen = ({ navigation }: Props) => {
  const styles = createStyles(useLayout());
  const profile = useGetProfileQuery().currentData;

  return (
    <FormLayout title="Account settings" onBackButtonPress={navigation.goBack} action={null}>
      <View style={styles.body}>
        <ListGroup label="Profile details">
          <ListRow icon="user" label="Name" value={profile?.name ?? '—'} />
          <ListRow icon="mail" label="Email" value={profile?.email ?? '—'} />
        </ListGroup>
      </View>
    </FormLayout>
  );
};

export default AccountSettingsScreen;
