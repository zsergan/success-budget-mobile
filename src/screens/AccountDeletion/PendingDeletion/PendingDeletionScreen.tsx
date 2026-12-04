import { useMemo } from 'react';
import { View } from 'react-native';

import { Banner, Button, FormLayout, ListGroup, ListRow } from '@components';
import { useLayout } from '@hooks';
import { formatDeadline } from '@shared/utils/deadline';
import usePendingDeletion from './usePendingDeletion';

import createStyles from './style';

// Replaces the app while the account waits for deletion: nothing of the ordinary session is loaded here.
const PendingDeletionScreen = () => {
  const styles = createStyles(useLayout());
  const {
    account,
    entry,
    status,
    isSessionEnded,
    isChecking,
    isUncertain,
    isFinalizing,
    checkAgain,
    signInAgain,
    logOut,
  } = usePendingDeletion();
  const deadline = useMemo(() => status?.scheduled_for && formatDeadline(status.scheduled_for), [status]);

  const banner = (() => {
    if (isSessionEnded) {
      return (
        <Banner
          variant="card"
          tone="warn"
          icon="lock"
          title="Sign in again to manage deletion"
          text="This session has ended. Deletion is still scheduled."
        />
      );
    }
    if (isChecking) {
      return (
        <Banner
          variant="card"
          tone="warn"
          icon="clock"
          title="Checking the request"
          text="The connection dropped before the answer arrived. Checking whether it went through."
        />
      );
    }
    if (isUncertain) {
      return (
        <Banner
          variant="card"
          tone="warn"
          title="Couldn’t confirm the result"
          text="We don’t know yet whether your last request went through. Check again before doing anything else."
        />
      );
    }
    if (isFinalizing) {
      return (
        <Banner
          variant="card"
          tone="warn"
          icon="clock"
          title="The deadline has passed"
          text="Your account is being deleted now. This can’t be stopped."
        />
      );
    }
    if (entry === 'signIn') {
      return (
        <Banner
          variant="card"
          tone="warn"
          icon="clock"
          title="Deletion is still scheduled"
          text="Signing in doesn’t cancel it. Choose Cancel deletion to keep your account."
        />
      );
    }
    if (entry === 'recovered') {
      return (
        <Banner
          variant="card"
          tone="success"
          title="Password updated"
          text="You can sign in again. Deletion is still scheduled."
        />
      );
    }

    return null;
  })();

  const action = (() => {
    if (isSessionEnded) return <Button title="Sign in again" variant="secondary" size="lg" onPress={signInAgain} />;
    if (isChecking) return <Button title="Checking…" busyTitle="Checking…" size="lg" isLoading onPress={() => {}} />;
    if (isUncertain) return <Button title="Check again" variant="secondary" size="lg" onPress={checkAgain} />;
    if (isFinalizing) {
      return <Button title="Deleting account…" busyTitle="Deleting account…" size="lg" isLoading onPress={() => {}} />;
    }

    return null;
  })();

  return (
    <FormLayout
      title="Account deletion scheduled"
      description="Until the date below, you can’t use the app with this account. Nothing is deleted before then."
      illustration={{ icon: 'clock', tone: 'warn' }}
      action={action}
      prompt={{ text: 'Not ready to decide?', linkTitle: 'Log out', onLinkPress: logOut }}
    >
      <View style={styles.body}>
        {banner}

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

        <ListGroup label="Deletes on">
          <ListRow
            icon="clock"
            label={deadline ? deadline.when : 'Checking the date…'}
            sub={deadline ? `${deadline.zone}, as confirmed by the server` : null}
            wrap
          />
        </ListGroup>
      </View>
    </FormLayout>
  );
};

export default PendingDeletionScreen;
