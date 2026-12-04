import { useEffect, useState } from 'react';
import * as yup from 'yup';
import { useForm, useWatch } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';

import type { ErrorResponse } from '@api/dto';
import { useSingleSubmit } from '@hooks';
import { useAppDispatch, useAppStore } from '@redux/hooks';
import { logoutMe } from '@redux/state/auth/thunks';
import { profileApi } from '@redux/state/profile/api';
import type { SignInNotice } from '@shared/types';
import { isConfirmedOffline } from '@shared/utils/network';
import { getPasswordRules, isStrongPassword, PASSWORD_MAX_BYTES, utf8Length } from '@shared/utils/password';
import type { ChangeFailure } from './changePasswordOutcome';
import { changeFailureOf } from './changePasswordOutcome';

// The current password is only checked by the server: an older account's may predate today's rules.
const schema = yup.object().shape({
  currentPassword: yup.string().default('').required('Enter your current password.'),
  newPassword: yup
    .string()
    .default('')
    .required('Enter a new password.')
    .test('strong', 'Too weak. Add what’s missing below.', (value) => isStrongPassword(value ?? ''))
    .test('max-bytes', 'Too long. Use a shorter password.', (value) => utf8Length(value ?? '') <= PASSWORD_MAX_BYTES),
  confirmPassword: yup
    .string()
    .default('')
    .required('Repeat the new password.')
    .test(
      'matches',
      'Passwords don’t match.',
      (value, { parent }) => !isStrongPassword(parent.newPassword) || value === parent.newPassword,
    ),
});

type FormData = yup.InferType<typeof schema>;

// `checking`: the answer was lost, so the session is asked whether it survived (a change ends every session).
// `unknown`: that check failed too; nothing is sent again until the outcome is known.
export type Phase = 'form' | 'checking' | 'unknown';

export type Banner =
  { kind: 'notSent' } | { kind: 'throttled'; retryAt: number } | { kind: 'server' } | { kind: 'sessionKept' };

const useChangePasswordForm = () => {
  const dispatch = useAppDispatch();
  const store = useAppStore();
  const [phase, setPhase] = useState<Phase>('form');
  const [banner, setBanner] = useState<Banner | null>(null);
  const [now, setNow] = useState(Date.now);

  const { control, handleSubmit, setError, setFocus, setValue, reset, formState } = useForm<FormData>({
    resolver: yupResolver(schema),
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });
  const [newPassword, confirmPassword] = useWatch({ control, name: ['newPassword', 'confirmPassword'] });
  const isStrong = isStrongPassword(newPassword ?? '');

  const retryAt = banner?.kind === 'throttled' ? banner.retryAt : null;
  useEffect(() => {
    if (retryAt === null) return;

    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [retryAt]);
  const isThrottled = retryAt !== null && now < retryAt;

  const email = () => profileApi.endpoints.getProfile.select()(store.getState()).data?.email ?? '';

  // Signing out drops every cached answer; Sign In then opens with the address and why.
  const endSession = (kind: SignInNotice['kind']) =>
    dispatch(
      logoutMe({
        reason: kind === 'passwordChanged' ? 'passwordChanged' : 'sessionExpired',
        notice: { email: email(), kind },
      }),
    );

  const checkSession = async () => {
    setPhase('checking');
    const result = await dispatch(
      profileApi.endpoints.getProfile.initiate(undefined, { forceRefetch: true, subscribe: false }),
    );
    const error = result.error as ErrorResponse | undefined;

    if (!error) {
      setPhase('form');
      setBanner({ kind: 'sessionKept' });
    } else if (error.isStale || error.statusCode === 401) {
      await endSession('passwordUnconfirmed');
    } else {
      setPhase('unknown');
    }
  };

  const handleFailure = async (failure: ChangeFailure) => {
    switch (failure.kind) {
      case 'wrongCurrent':
        setValue('currentPassword', '');
        setError('currentPassword', { message: 'That’s not your current password.' }, { shouldFocus: true });
        return;
      case 'invalid':
        setError('newPassword', { message: failure.text }, { shouldFocus: true });
        return;
      case 'throttled':
        setNow(Date.now());
        setBanner({ kind: 'throttled', retryAt: failure.retryAt });
        return;
      case 'sessionEnded':
        await endSession('sessionEnded');
        return;
      case 'lostAnswer':
        await checkSession();
        return;
      case 'server':
        setBanner({ kind: 'server' });
    }
  };

  const save = async ({ currentPassword, newPassword: password }: FormData) => {
    if (isThrottled) return;
    setBanner(null);

    // Only a confirmed absence of internet means nothing was sent.
    if (await isConfirmedOffline()) {
      setBanner({ kind: 'notSent' });
      return;
    }

    const result = await dispatch(
      profileApi.endpoints.changePassword.initiate(
        { current_password: currentPassword, new_password: password },
        { track: false },
      ),
    );

    if (!result.error) {
      reset();
      await endSession('passwordChanged');
      return;
    }

    await handleFailure(changeFailureOf(result.error as ErrorResponse));
  };

  const submit = useSingleSubmit((data: FormData) => save(data));

  return {
    control,
    phase,
    banner,
    waitMs: retryAt === null ? 0 : retryAt - now,
    isThrottled,
    isSubmitting: formState.isSubmitting,
    onSubmit: handleSubmit(submit),
    checkAgain: () => void checkSession(),
    signInAgain: () => void endSession('passwordUnconfirmed'),
    passwordRules: getPasswordRules(newPassword ?? ''),
    isNewValid: isStrong && utf8Length(newPassword ?? '') <= PASSWORD_MAX_BYTES,
    isConfirmValid: isStrong && !!confirmPassword && confirmPassword === newPassword,
    focusField: setFocus,
  };
};

export default useChangePasswordForm;
