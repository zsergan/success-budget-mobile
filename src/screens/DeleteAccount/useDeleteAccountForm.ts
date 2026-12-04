import { useEffect, useState } from 'react';
import * as yup from 'yup';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';

import type { AccountDeletionMode, ErrorResponse } from '@api/dto';
import { ApiErrorCode } from '@api/dto';
import { useAppDispatch, useAppSelector, useAppStore } from '@redux/hooks';
import { deletionManagementLeft } from '@redux/state/accountDeletion/slice';
import type { DeletionFailure } from '@redux/state/accountDeletion/thunks';
import {
  checkDeletionStatus,
  openDeletionSession,
  settleDeletion,
  submitDeletion,
} from '@redux/state/accountDeletion/thunks';
import { profileApi } from '@redux/state/profile/api';
import { isConfirmedOffline } from '@shared/utils/network';

const DEFAULT_WAIT_MS = 60_000;

const schema = yup.object({
  // Checked by the server as it is: never trimmed, and no strength rules for an existing password.
  password: yup.string().required('Enter your current password.'),
});

export type FormBanner = { kind: 'notSent' } | { kind: 'server' } | { kind: 'sessionEnded' } | null;

// What the final confirmation says after its request: nothing yet, or why it stays open.
export type ConfirmState =
  'ready' | 'busy' | 'offline' | 'notSaved' | 'declined' | 'throttled' | 'checking' | 'uncertain' | 'notApplied';

// A 400, never a 401: a mistyped password must not end the signed-in session.
const isWrongPassword = (error: ErrorResponse) => error.code === ApiErrorCode.INVALID_CREDENTIALS;

const useDeleteAccountForm = () => {
  const dispatch = useAppDispatch();
  const store = useAppStore();
  const profile = useAppSelector((state) => profileApi.endpoints.getProfile.select()(state).data);
  const [mode, setMode] = useState<AccountDeletionMode | null>(null);
  const [banner, setBanner] = useState<FormBanner>(null);
  const [retryAt, setRetryAt] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const [isOpening, setOpening] = useState(false);
  const [confirming, setConfirming] = useState<{ mode: AccountDeletionMode; state: ConfirmState } | null>(null);
  const { control, handleSubmit, setError, setValue, setFocus, watch } = useForm({
    resolver: yupResolver(schema),
    defaultValues: { password: '' },
  });
  const password = watch('password');
  const waitMs = retryAt === null ? 0 : Math.max(0, retryAt - now);

  useEffect(() => {
    if (retryAt === null) return;
    const timer = setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= retryAt) setRetryAt(null);
    }, 1000);
    return () => clearInterval(timer);
  }, [retryAt]);

  // A deletion session opened here but not used ends with the screen; scheduling or deleting moves it on first.
  useEffect(
    () => () => {
      const { screen, credential } = store.getState().accountDeletion;
      if (screen === null && credential) dispatch(deletionManagementLeft());
    },
    [dispatch, store],
  );

  const clearPassword = () => {
    setValue('password', '');
    dispatch(deletionManagementLeft());
  };

  const open = handleSubmit(async ({ password: entered }) => {
    if (!mode || !profile || isOpening || waitMs > 0) return;

    setBanner(null);
    if (await isConfirmedOffline()) return setBanner({ kind: 'notSent' });

    setOpening(true);
    const result = await dispatch(
      openDeletionSession({
        password: entered,
        account: { email: profile.email, name: profile.name ?? null, userId: profile.id },
      }),
    );
    setOpening(false);

    if (result.kind === 'opened') return setConfirming({ mode, state: 'ready' });

    const { error } = result;
    if (error.isStale) return;
    if (error.statusCode === 429) {
      setNow(Date.now());
      return setRetryAt(Date.now() + (error.retryAfterMs ?? DEFAULT_WAIT_MS));
    }
    if (error.statusCode === 0) return setBanner({ kind: 'notSent' });
    if (isWrongPassword(error)) {
      setValue('password', '');
      setError('password', { message: 'That’s not your current password.' }, { shouldFocus: true });
      return;
    }
    setBanner({ kind: 'server' });
  });

  const setConfirmState = (state: ConfirmState) => setConfirming((current) => current && { ...current, state });

  // A lost answer is never sent again: the status says what happened.
  const check = async (chosen: AccountDeletionMode) => {
    setConfirmState('checking');
    const checked = await dispatch(checkDeletionStatus());

    if (checked.kind === 'known') {
      const settled = await dispatch(settleDeletion(chosen, checked.status));
      if (settled === 'active') setConfirmState('notApplied');
      return;
    }
    if (checked.failure.kind === 'sessionEnded') return endConfirmation();
    if (checked.failure.kind !== 'stale') setConfirmState('uncertain');
  };

  const endConfirmation = () => {
    setConfirming(null);
    clearPassword();
    setBanner({ kind: 'sessionEnded' });
  };

  const failed = (failure: DeletionFailure, chosen: AccountDeletionMode) => {
    switch (failure.kind) {
      case 'offline':
        return setConfirmState('offline');
      case 'notSaved':
        return setConfirmState('notSaved');
      case 'unknown':
        return void check(chosen);
      case 'sessionEnded':
        return endConfirmation();
      case 'rateLimited':
        return setConfirmState('throttled');
      case 'declined':
        return setConfirmState('declined');
      case 'stale':
        return setConfirming(null);
    }
  };

  const submit = async () => {
    if (!confirming) return;
    const chosen = confirming.mode;

    setConfirmState('busy');
    const result = await dispatch(submitDeletion(chosen));

    if (result.kind === 'answered') {
      const settled = await dispatch(settleDeletion(chosen, result.status));
      if (settled === 'active') setConfirmState('notApplied');
      return;
    }
    failed(result.failure, chosen);
  };

  return {
    control,
    mode,
    setMode,
    banner,
    waitMs,
    isOpening,
    canContinue: !!mode && password.length > 0 && waitMs === 0 && !isOpening,
    open,
    confirming,
    submit,
    checkAgain: () => confirming && check(confirming.mode),
    // Back keeps the choice; the password is asked again, as the deletion session it opened ends.
    closeConfirmation: () => {
      setConfirming(null);
      clearPassword();
      setFocus('password');
    },
    email: profile?.email ?? '',
  };
};

export default useDeleteAccountForm;
