import { Button, FormLayout, ListGroup, ListRow } from '@components';
import { useAppDispatch, useAppSelector } from '@redux/hooks';
import { selectAccountDeletion } from '@redux/state/accountDeletion/selectors';
import { deletionManagementLeft } from '@redux/state/accountDeletion/slice';

// The account is active again with the new session the cancellation returned; the app loads its data meanwhile.
const DeletionCancelledScreen = () => {
  const dispatch = useAppDispatch();
  const { account } = useAppSelector(selectAccountDeletion);

  return (
    <FormLayout
      title="Deletion cancelled"
      description="Your account is active again. Changes other members made in shared spaces while you were away stay as they are."
      illustration={{ icon: 'check', tone: 'ok' }}
      action={<Button title="Continue to the app" size="lg" onPress={() => dispatch(deletionManagementLeft())} />}
    >
      {account && (
        <ListGroup label="Account">
          <ListRow
            initial={account.name ?? account.email}
            label={account.name ?? account.email}
            sub={account.name ? account.email : null}
            wrap
          />
        </ListGroup>
      )}
    </FormLayout>
  );
};

export default DeletionCancelledScreen;
