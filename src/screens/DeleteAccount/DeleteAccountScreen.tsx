import { useState } from 'react';
import { View } from 'react-native';
import { Controller } from 'react-hook-form';

import type { AccountDeletionMode } from '@api/dto';
import type { Confirmation } from '@components/ConfirmationSheet/ConfirmationSheet';
import {
  Banner,
  Button,
  ConfirmationSheet,
  FormLayout,
  ListGroup,
  ListRow,
  PasswordInput,
  TextLink,
} from '@components';
import { useKeyboardLayout } from '@hooks';
import { useAppDispatch } from '@redux/hooks';
import { logoutMe } from '@redux/state/auth/thunks';
import type { ScreenNames } from '@shared/enums';
import type { RootStackScreenProps } from '@shared/types';
import { formatWait } from '@shared/utils/deadline';
import type { ConfirmState } from './useDeleteAccountForm';
import useDeleteAccountForm from './useDeleteAccountForm';

import styles from './style';

type Props = RootStackScreenProps<ScreenNames.DELETE_ACCOUNT_SCREEN>;

const CONFIRMATION: Record<AccountDeletionMode, { title: string; description: string; label: string; busy: string }> = {
  seven_days: {
    title: 'Schedule deletion?',
    description:
      'Your access ends now. Your account and the spaces only you use are deleted seven days after confirmation. You can cancel until then.',
    label: 'Schedule deletion',
    busy: 'Scheduling…',
  },
  immediate: {
    title: 'Delete your account now?',
    description:
      'Your account and spaces where you’re the only member will be permanently deleted now. Shared spaces with other members and their transaction history will remain, showing your entries as Deleted member. This can’t be undone.',
    label: 'Delete now',
    busy: 'Deleting…',
  },
};

const MESSAGES: Partial<Record<ConfirmState, Confirmation['message']>> = {
  offline: {
    tone: 'warn',
    text: 'Couldn’t reach the server. The request couldn’t be sent. Check your connection and try again.',
  },
  notSaved: {
    tone: 'warn',
    text: 'Couldn’t prepare the request. Nothing was sent, as this device couldn’t save it first. Try again.',
  },
  declined: {
    tone: 'danger',
    text: 'Deletion wasn’t accepted. The server declined the request. Your account is unchanged; try again later.',
  },
  throttled: { tone: 'warn', text: 'Too many attempts. Wait a few minutes, then try again.' },
  checking: {
    tone: 'warn',
    text: 'Checking the request. The connection dropped before the answer arrived. Checking whether it went through.',
  },
  uncertain: {
    tone: 'warn',
    text: 'Couldn’t confirm the result. We don’t know yet whether the request went through. Check again before doing anything else.',
  },
  notApplied: { tone: 'warn', text: 'Deletion didn’t go through. Your account is unchanged; you can try again.' },
};

// Account settings → Delete account: what happens, when, the password, then one confirmation worded for the choice.
const DeleteAccountScreen = ({ navigation }: Props) => {
  const dispatch = useAppDispatch();
  const { isKeyboardUp } = useKeyboardLayout();
  const form = useDeleteAccountForm();
  const [isAskingRecovery, setAskingRecovery] = useState(false);
  const { confirming } = form;

  const choice = (mode: AccountDeletionMode, label: string, sub: string, icon: 'clock' | 'trash') => {
    const isSelected = form.mode === mode;

    return (
      <ListRow
        icon={icon}
        label={label}
        sub={sub}
        danger={mode === 'immediate'}
        selected={isSelected}
        chevron={false}
        wrap
        onPress={() => form.setMode(mode)}
        accessibilityRole="radio"
        accessibilityLabel={`${label}${isSelected ? ', selected' : ''}`}
      />
    );
  };

  const banner = (() => {
    if (form.waitMs > 0) {
      return (
        <Banner
          variant="card"
          tone="danger"
          title="Too many attempts"
          text={`Password checks are paused for a few minutes. Try again in ${formatWait(form.waitMs)}.`}
        />
      );
    }
    switch (form.banner?.kind) {
      case 'notSent':
        return (
          <Banner
            variant="card"
            tone="danger"
            icon="offline"
            title="Couldn’t reach the server"
            text="The request couldn’t be sent. Check your connection and try again."
          />
        );
      case 'server':
        return (
          <Banner
            variant="card"
            tone="danger"
            title="Couldn’t check your password"
            text="Something went wrong on our side. Try again in a moment."
          />
        );
      case 'sessionEnded':
        return (
          <Banner
            variant="card"
            tone="warn"
            icon="lock"
            title="Enter your password again"
            text="The confirmation took too long. Nothing was deleted."
          />
        );
      default:
        return null;
    }
  })();

  const confirmation: Confirmation | null = confirming && {
    ...(() => {
      const copy = CONFIRMATION[confirming.mode];
      const isBusy = confirming.state === 'busy' || confirming.state === 'checking';
      const isUnknown = confirming.state === 'uncertain' || confirming.state === 'checking';

      return {
        title: copy.title,
        description: copy.description,
        message: MESSAGES[confirming.state],
        isPending: isBusy,
        primaryAction: isUnknown
          ? { label: 'Check again', busyLabel: 'Checking…', tone: 'neutral' as const, onPress: form.checkAgain }
          : { label: copy.label, busyLabel: copy.busy, tone: 'danger' as const, onPress: form.submit },
        secondaryAction: isUnknown ? null : { label: 'Back', onPress: form.closeConfirmation },
        isDismissible: !isBusy && !isUnknown,
      };
    })(),
    onCancel: form.closeConfirmation,
  };

  return (
    <>
      <FormLayout
        title="Delete account"
        isPushed
        description={isKeyboardUp ? undefined : 'Choose when, then confirm with your password.'}
        onBackButtonPress={() => navigation.goBack()}
        action={
          form.waitMs > 0 ? (
            <Button title={`Try again in ${formatWait(form.waitMs)}`} size="lg" disabled onPress={() => {}} />
          ) : (
            <Button
              title="Continue"
              variant="danger"
              size="lg"
              disabled={!form.canContinue}
              isLoading={form.isOpening}
              busyTitle="Checking…"
              onPress={form.open}
            />
          )
        }
      >
        <View style={styles.body}>
          {banner}

          <ListGroup label="What happens">
            <ListRow
              icon="user"
              label="Spaces only you use"
              sub="Deleted for good, with their history, when deletion completes."
              wrap
            />
            <ListRow
              icon="users"
              label="Shared spaces"
              sub="Stay with the other members. A space you own passes to another member under the usual ownership rule."
              wrap
            />
            <ListRow
              icon="list"
              label="Your entries in shared spaces"
              sub="Stay in the history, shown as Deleted member."
              wrap
            />
          </ListGroup>

          <ListGroup label="When">
            {choice(
              'seven_days',
              'Delete in 7 days',
              'Access ends now. You can cancel until the deadline, seven days after confirmation.',
              'clock',
            )}
            {choice(
              'immediate',
              'Delete now',
              'Your account and spaces only you use go now; shared history stays. Can’t be undone.',
              'trash',
            )}
          </ListGroup>

          <Controller
            name="password"
            control={form.control}
            render={({ field: { ref, onChange, onBlur, value }, fieldState: { error } }) => (
              <PasswordInput
                ref={ref}
                variant="outlined"
                label="Current password"
                iconLeft="lock"
                value={value}
                placeholder="Your current password"
                onChangeText={onChange}
                onBlur={onBlur}
                editable={!form.isOpening && form.waitMs === 0}
                textContentType="password"
                autoComplete="current-password"
                returnKeyType="done"
                onSubmitEditing={() => form.canContinue && form.open()}
                error={error?.message}
              />
            )}
          />

          {!isKeyboardUp && (
            <View style={styles.forgot}>
              <TextLink title="Forgot your password?" onPress={() => setAskingRecovery(true)} />
            </View>
          )}
        </View>
      </FormLayout>

      <ConfirmationSheet
        confirmation={
          confirmation ??
          (isAskingRecovery
            ? {
                title: 'Reset your password?',
                description:
                  'You’ll be signed out and can reset it with a code sent to your email. A reset signs you out everywhere.',
                primaryAction: {
                  label: 'Reset password',
                  onPress: () => {
                    setAskingRecovery(false);
                    void dispatch(logoutMe({ notice: { email: form.email, kind: 'recovery' } }));
                  },
                },
                onCancel: () => setAskingRecovery(false),
              }
            : null)
        }
      />
    </>
  );
};

export default DeleteAccountScreen;
