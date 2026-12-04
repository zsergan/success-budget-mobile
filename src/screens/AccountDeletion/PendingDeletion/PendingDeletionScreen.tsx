import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { Banner, Button, ConfirmationSheet, FormLayout, ListGroup, ListRow } from '@components';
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
    isPending,
    isFinalizing,
    running,
    problem,
    cancel,
    deleteNow,
    checkAgain,
    signInAgain,
    logOut,
  } = usePendingDeletion();
  const [isAskingDeleteNow, setAskingDeleteNow] = useState(false);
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
      return entry === 'deleting' ? (
        <Banner
          variant="card"
          tone="warn"
          icon="clock"
          title="Deleting your account"
          text="This can’t be stopped. It takes a moment."
        />
      ) : (
        <Banner
          variant="card"
          tone="warn"
          icon="clock"
          title="The deadline has passed"
          text="Your account is being deleted now. This can’t be stopped."
        />
      );
    }
    if (problem === 'notSent') {
      return (
        <Banner
          variant="card"
          tone="warn"
          icon="offline"
          title="Couldn’t reach the server"
          text="The request couldn’t be sent. Check your connection and try again."
        />
      );
    }
    if (problem === 'notSaved') {
      return (
        <Banner
          variant="card"
          tone="warn"
          title="Couldn’t prepare the request"
          text="Nothing was sent, as this device couldn’t save it first. Try again."
        />
      );
    }
    if (problem === 'throttled') {
      return (
        <Banner variant="card" tone="danger" title="Too many attempts" text="Wait a few minutes, then try again." />
      );
    }
    if (problem === 'declined') {
      return (
        <Banner
          variant="card"
          tone="danger"
          title="The request wasn’t accepted"
          text="The server declined it, so nothing changed. Try again later."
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
    if (!isPending) return null;

    return (
      <>
        <Button
          title="Cancel deletion"
          busyTitle="Cancelling…"
          size="lg"
          isLoading={running === 'cancel'}
          disabled={running !== null}
          onPress={cancel}
        />
        <Button
          title="Delete now"
          variant="dangerText"
          size="lg"
          disabled={running !== null}
          onPress={() => setAskingDeleteNow(true)}
        />
      </>
    );
  })();

  return (
    <>
      <FormLayout
        title="Account deletion scheduled"
        description="Until the date below, you can’t use the app with this account. Nothing is deleted before then."
        illustration={{ icon: 'clock', tone: 'warn' }}
        action={action}
        prompt={running ? undefined : { text: 'Not ready to decide?', linkTitle: 'Log out', onLinkPress: logOut }}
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

      <ConfirmationSheet
        confirmation={
          isAskingDeleteNow
            ? {
                title: 'Delete your account now?',
                description:
                  'Your account and spaces where you’re the only member will be permanently deleted now. Shared spaces with other members and their transaction history will remain, showing your entries as Deleted member. This can’t be undone.',
                primaryAction: {
                  label: 'Delete now',
                  tone: 'danger',
                  onPress: () => {
                    setAskingDeleteNow(false);
                    void deleteNow();
                  },
                },
                secondaryAction: { label: 'Back', onPress: () => setAskingDeleteNow(false) },
                onCancel: () => setAskingDeleteNow(false),
              }
            : null
        }
      />
    </>
  );
};

export default PendingDeletionScreen;
