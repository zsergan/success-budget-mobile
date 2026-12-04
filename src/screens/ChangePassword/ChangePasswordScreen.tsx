import { useState } from 'react';
import { View } from 'react-native';
import { Controller } from 'react-hook-form';

import { Banner, Button, ConfirmationSheet, FormLayout, PasswordInput, TextLink } from '@components';
import PasswordRules from '@components/Form/PasswordRules/PasswordRules';
import { useKeyboardLayout } from '@hooks';
import { useAppDispatch, useAppStore } from '@redux/hooks';
import { logoutMe } from '@redux/state/auth/thunks';
import { profileApi } from '@redux/state/profile/api';
import type { ScreenNames } from '@shared/enums';
import type { RootStackScreenProps } from '@shared/types';
import { formatWait } from './changePasswordOutcome';
import useChangePasswordForm from './useChangePasswordForm';

import styles from './style';

type Props = RootStackScreenProps<ScreenNames.CHANGE_PASSWORD_SCREEN>;

const ChangePasswordScreen = ({ navigation }: Props) => {
  const dispatch = useAppDispatch();
  const store = useAppStore();
  const { isKeyboardUp, isCompact } = useKeyboardLayout();
  const {
    control,
    phase,
    banner,
    waitMs,
    isThrottled,
    isSubmitting,
    onSubmit,
    checkAgain,
    signInAgain,
    passwordRules,
    isNewValid,
    isConfirmValid,
    focusField,
  } = useChangePasswordForm();
  const [isAskingRecovery, setAskingRecovery] = useState(false);
  const isLocked = isSubmitting || phase !== 'form';

  // Recovery lives with Sign In: the session ends first, and a reset would end it anyway.
  const startRecovery = () => {
    const email = profileApi.endpoints.getProfile.select()(store.getState()).data?.email ?? '';
    setAskingRecovery(false);
    void dispatch(logoutMe({ notice: { email, kind: 'recovery' } }));
  };

  const shownBanner = (() => {
    if (phase === 'checking') {
      return (
        <Banner
          variant="card"
          tone="warn"
          icon="clock"
          title="Checking whether your password changed"
          text="The connection dropped before the answer arrived."
        />
      );
    }
    if (phase === 'unknown') {
      return (
        <Banner
          variant="card"
          tone="warn"
          title="Couldn’t confirm the change"
          text="Your password may or may not have changed. Check again before trying another one."
        />
      );
    }

    switch (banner?.kind) {
      case 'notSent':
        return (
          <Banner
            variant="card"
            tone="warn"
            icon="offline"
            title="Couldn’t reach the server"
            text="The request couldn’t be sent. Everything typed is kept; check your connection and try again."
            actionLabel="Retry"
            isBusy={isSubmitting}
            onAction={onSubmit}
          />
        );
      case 'throttled':
        return (
          <Banner
            variant="card"
            tone="warn"
            icon="clock"
            title="Too many attempts"
            text={
              isThrottled
                ? `Password checks are paused for a few minutes. Try again in ${formatWait(waitMs)}.`
                : 'You can try again now.'
            }
          />
        );
      case 'server':
        return (
          <Banner
            variant="card"
            tone="warn"
            title="Couldn’t change the password"
            text="The server couldn’t complete the change. Everything typed is kept; try again."
            actionLabel="Retry"
            isBusy={isSubmitting}
            onAction={onSubmit}
          />
        );
      case 'sessionKept':
        return (
          <Banner
            variant="card"
            tone="warn"
            title="Couldn’t confirm the change"
            text="You’re still signed in, so the change most likely didn’t go through. Everything typed is kept; try again."
          />
        );
      default:
        return null;
    }
  })();

  const action =
    phase === 'checking' ? (
      <Button title="Checking…" busyTitle="Checking…" size="lg" isLoading onPress={() => {}} />
    ) : phase === 'unknown' ? (
      <>
        <Button title="Check again" variant="secondary" size="lg" onPress={checkAgain} />
        {!isKeyboardUp && <Button title="Sign in again" variant="outline" size="lg" onPress={signInAgain} />}
      </>
    ) : (
      <Button
        title="Save new password"
        busyTitle="Saving…"
        size="lg"
        withShadow
        isLoading={isSubmitting}
        disabled={isThrottled}
        onPress={onSubmit}
      />
    );

  return (
    <>
      <FormLayout
        title="Change password"
        description={isCompact ? undefined : 'Enter your current password, then choose a new one.'}
        onBackButtonPress={isLocked ? undefined : navigation.goBack}
        action={action}
      >
        {shownBanner && <View style={styles.banner}>{shownBanner}</View>}

        <View style={styles.fields}>
          <Controller
            name="currentPassword"
            control={control}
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
                editable={!isLocked}
                textContentType="password"
                autoComplete="current-password"
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => focusField('newPassword')}
                error={error?.message}
              />
            )}
          />

          <View style={styles.passwordField}>
            <Controller
              name="newPassword"
              control={control}
              render={({ field: { ref, onChange, onBlur, value }, fieldState: { error } }) => (
                <PasswordInput
                  ref={ref}
                  variant="outlined"
                  label="New password"
                  iconLeft="lock"
                  value={value}
                  placeholder="At least 8 characters"
                  onChangeText={onChange}
                  onBlur={onBlur}
                  editable={!isLocked}
                  textContentType="newPassword"
                  autoComplete="new-password"
                  returnKeyType="next"
                  submitBehavior="submit"
                  onSubmitEditing={() => focusField('confirmPassword')}
                  hint="At least 8 characters, including a letter and a number."
                  isValid={isNewValid}
                  error={error?.message}
                />
              )}
            />

            <PasswordRules rules={passwordRules} />
          </View>

          <Controller
            name="confirmPassword"
            control={control}
            render={({ field: { ref, onChange, onBlur, value }, fieldState: { error } }) => (
              <PasswordInput
                ref={ref}
                variant="outlined"
                label="Confirm new password"
                iconLeft="lock"
                value={value}
                placeholder="Repeat the new password"
                onChangeText={onChange}
                onBlur={onBlur}
                editable={!isLocked}
                textContentType="newPassword"
                autoComplete="new-password"
                returnKeyType="done"
                onSubmitEditing={onSubmit}
                isValid={isConfirmValid}
                error={error?.message}
              />
            )}
          />
        </View>

        {!isKeyboardUp && !isLocked && (
          <View style={styles.forgot}>
            <TextLink title="Forgot your current password?" onPress={() => setAskingRecovery(true)} />
          </View>
        )}
      </FormLayout>

      <ConfirmationSheet
        confirmation={
          isAskingRecovery
            ? {
                title: 'Reset your password?',
                description:
                  'You’ll be signed out and can reset it with a code sent to your email. A reset signs you out everywhere.',
                primaryAction: { label: 'Reset password', onPress: startRecovery },
                onCancel: () => setAskingRecovery(false),
              }
            : null
        }
      />
    </>
  );
};

export default ChangePasswordScreen;
