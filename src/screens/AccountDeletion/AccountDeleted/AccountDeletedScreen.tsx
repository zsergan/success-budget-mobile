import { Text } from 'react-native';

import { Button, FormLayout } from '@components';
import { useThemedStyles } from '@hooks';
import { useAppDispatch, useAppSelector } from '@redux/hooks';
import { selectAccountDeletion } from '@redux/state/accountDeletion/selectors';
import { deletionManagementLeft } from '@redux/state/accountDeletion/slice';

import createStyles from './style';

// The server confirmed the account is gone; nothing of it is left on the device. Done opens Welcome.
const AccountDeletedScreen = () => {
  const dispatch = useAppDispatch();
  const { account } = useAppSelector(selectAccountDeletion);
  const styles = useThemedStyles(createStyles);

  return (
    <FormLayout
      title="Your account has been deleted"
      description="Spaces only you used are gone. Shared spaces stay with their members, where your entries show as Deleted member."
      illustration={{ icon: 'check', tone: 'neutral' }}
      action={<Button title="Done" variant="secondary" size="lg" onPress={() => dispatch(deletionManagementLeft())} />}
    >
      {account?.email ? <Text style={styles.note}>A confirmation email is on its way to {account.email}.</Text> : null}
    </FormLayout>
  );
};

export default AccountDeletedScreen;
