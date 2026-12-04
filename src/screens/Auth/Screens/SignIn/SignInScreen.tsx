import { useEffect, useMemo } from 'react';
import { View } from 'react-native';
import { Controller } from 'react-hook-form';

import { Banner, Button, Input, PasswordInput, PendingInvitationNotice, TextLink } from '@components';
import type { RootStackScreenProps } from '@shared/types';
import { ScreenNames } from '@shared/enums';
import FormLayout from '@components/FormLayout/FormLayout';
import SignInFailureBanner from './components/SignInFailureBanner/SignInFailureBanner';
import SignInNoticeBanner from './components/SignInNoticeBanner/SignInNoticeBanner';
import useSignInForm from './useSignInForm';

import styles from './style';

interface Props extends RootStackScreenProps<ScreenNames.SIGN_IN_SCREEN> {}

const SignInScreen = ({ navigation, route }: Props) => {
  const passwordReset = route.params?.passwordReset;
  const notice = route.params?.notice;
  const prefill = useMemo(() => passwordReset ?? notice, [passwordReset, notice]);
  const { control, onSubmit, isSubmitting, isSubmitDisabled, failure, focusField, getRecoveryEmail } = useSignInForm(
    prefill,
    passwordReset?.outcome === 'updated',
  );
  const isWrongCredentials = failure?.kind === 'credentials';

  // Back from recovery, the password is next; focused once the screen has appeared, since a focus during the
  // transition blurs again and marks the empty field as touched.
  useEffect(() => {
    if (!passwordReset && !notice) return;

    const unsubscribe = navigation.addListener('transitionEnd', (event) => {
      if (event.data.closing) return;

      unsubscribe();
      focusField('password');
    });

    return unsubscribe;
  }, [navigation, passwordReset, notice, focusField]);

  return (
    <FormLayout
      title="Welcome back"
      description="Sign in to your Success Budget account."
      headerAccessory={<PendingInvitationNotice />}
      onBackButtonPress={() => navigation.goBack()}
      action={
        <Button
          title="Sign In"
          size="lg"
          withShadow
          onPress={onSubmit}
          disabled={isSubmitDisabled}
          isLoading={isSubmitting}
        />
      }
      prompt={{
        text: 'No account yet?',
        linkTitle: 'Create account',
        onLinkPress: () => navigation.navigate(ScreenNames.SIGN_UP_SCREEN, undefined, { pop: true }),
      }}
    >
      {failure ? (
        <View style={styles.failure}>
          <SignInFailureBanner failure={failure} isRetrying={isSubmitting} onRetry={onSubmit} />
        </View>
      ) : notice && notice.kind !== 'recovery' ? (
        <View style={styles.failure}>
          <SignInNoticeBanner notice={notice} />
        </View>
      ) : (
        passwordReset && (
          <View style={styles.failure}>
            {passwordReset.outcome === 'updated' ? (
              <Banner variant="card" tone="success" title="Password updated." text="Sign in with your new password." />
            ) : (
              <Banner
                variant="card"
                tone="warn"
                title="Your password may have changed"
                text="We couldn’t confirm the reset. Try the new password; if it’s refused, reset it again."
                actionLabel="Reset again"
                onAction={() => navigation.navigate(ScreenNames.FORGOT_PASSWORD_SCREEN, { email: passwordReset.email })}
              />
            )}
          </View>
        )
      )}

      <View style={styles.fields}>
        <Controller
          name="email"
          control={control}
          render={({ field: { ref, onChange, onBlur, value }, formState: { errors } }) => (
            <Input
              ref={ref}
              variant="outlined"
              label="Email"
              iconLeft="mail"
              value={value}
              placeholder="you@example.com"
              onChangeText={onChange}
              onBlur={onBlur}
              keyboardType="email-address"
              textContentType="username"
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => focusField('password')}
              error={
                errors.email?.message ??
                (isWrongCredentials ? 'No account matches this email and password.' : undefined)
              }
            />
          )}
        />

        <Controller
          name="password"
          control={control}
          render={({ field: { ref, onChange, onBlur, value }, formState: { errors } }) => (
            <PasswordInput
              ref={ref}
              variant="outlined"
              label="Password"
              iconLeft="lock"
              value={value}
              placeholder="••••••••"
              onChangeText={onChange}
              onBlur={onBlur}
              textContentType="password"
              autoComplete="current-password"
              returnKeyType="go"
              onSubmitEditing={onSubmit}
              error={errors.password?.message}
            />
          )}
        />
      </View>

      <View style={styles.forgotPassword}>
        <TextLink
          title="Forgot password?"
          onPress={() => navigation.navigate(ScreenNames.FORGOT_PASSWORD_SCREEN, { email: getRecoveryEmail() })}
        />
      </View>
    </FormLayout>
  );
};

export default SignInScreen;
