import { Text } from 'react-native';

import { Button, FormLayout } from '@components';
import { useThemedStyles } from '@hooks';
import { useAppDispatch, useAppSelector } from '@redux/hooks';
import type { LocalCleanup } from '@redux/state/accountDeletion/initialState';
import { selectAccountDeletion } from '@redux/state/accountDeletion/selectors';
import { deletionManagementLeft } from '@redux/state/accountDeletion/slice';

import createStyles from './style';

// What still sits on the device when removing the account's data didn't finish; nothing is said once it's gone.
const CLEANUP_NOTES: Partial<Record<LocalCleanup, string>> = {
  retrying:
    'Some data this device kept for the account couldn’t be removed yet. It’s removed the next time the app opens.',
  failed: 'Some data this device kept for the account couldn’t be removed. Deleting the app removes it.',
  unidentified:
    'This device couldn’t tell which of its saved data was this account’s, so unsent entries may still be on it. Deleting the app removes them.',
};

// The server confirmed the account is gone, and the device removed what it kept for it. Done opens Welcome.
const AccountDeletedScreen = () => {
  const dispatch = useAppDispatch();
  const { account, localCleanup } = useAppSelector(selectAccountDeletion);
  const cleanupNote = localCleanup && CLEANUP_NOTES[localCleanup];
  const styles = useThemedStyles(createStyles);

  return (
    <FormLayout
      title="Your account has been deleted"
      description="Spaces only you used are gone. Shared spaces stay with their members, where your entries show as Deleted member."
      illustration={{ icon: 'check', tone: 'neutral' }}
      action={<Button title="Done" variant="secondary" size="lg" onPress={() => dispatch(deletionManagementLeft())} />}
    >
      {account?.email ? <Text style={styles.note}>A confirmation email is on its way to {account.email}.</Text> : null}
      {cleanupNote ? <Text style={styles.note}>{cleanupNote}</Text> : null}
    </FormLayout>
  );
};

export default AccountDeletedScreen;
