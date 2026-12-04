import { useEffect, useEffectEvent } from 'react';
import { AppState } from 'react-native';
import { skipToken } from '@reduxjs/toolkit/query';

import type { ErrorResponse } from '@api/dto';
import { ApiErrorCode } from '@api/dto';
import { useAppDispatch, useAppSelector } from '@redux/hooks';
import { accountDeletionApi } from '@redux/state/accountDeletion/api';
import { isCredentialExpired, selectAccountDeletion } from '@redux/state/accountDeletion/selectors';
import { deletionAnswered, deletionCredentialEnded, deletionManagementLeft } from '@redux/state/accountDeletion/slice';
import { finishDeletedAccount, signInToManageDeletion } from '@redux/state/accountDeletion/thunks';
import { runLaunch } from '@redux/state/launch/thunks';

// A timer longer than this is not kept: a return to the app checks again anyway.
const MAX_TIMER_MS = 2 ** 31 - 1;

const isSessionInvalid = (error: unknown) =>
  (error as Partial<ErrorResponse> | undefined)?.code === ApiErrorCode.ACCOUNT_DELETION_SESSION_INVALID;

// The pending deletion as the server reports it to this deletion session. The status is fetched on opening, on every
// return to the app and when the deadline passes; the device's clock never decides anything.
const usePendingDeletion = () => {
  const dispatch = useAppDispatch();
  const { credential, credentialKey, account, entry, unanswered } = useAppSelector(selectAccountDeletion);
  const query = accountDeletionApi.endpoints.getDeletionStatus.useQuery(
    credential ? { key: credentialKey } : skipToken,
    { refetchOnMountOrArgChange: true },
  );
  const status = query.currentData;
  const error = query.error as ErrorResponse | undefined;

  const recheck = useEffectEvent(() => {
    if (!credential) return;
    if (isCredentialExpired(credential.expiresAt)) dispatch(deletionCredentialEnded());
    else void query.refetch();
  });

  useEffect(() => {
    if (isSessionInvalid(error)) dispatch(deletionCredentialEnded());
  }, [dispatch, error]);

  // A fresh status answers whatever request was waiting: it reports what committed.
  useEffect(() => {
    if (!status || query.isFetching) return;
    if (unanswered) dispatch(deletionAnswered());

    if (status.state === 'deleted') void dispatch(finishDeletedAccount());
    else if (status.state === 'active') {
      dispatch(deletionManagementLeft());
      void dispatch(runLaunch());
    }
  }, [dispatch, status, query.isFetching, unanswered]);

  // The session lasts 15 minutes from its creation and is never extended.
  useEffect(() => {
    if (!credential) return;

    const timer = setTimeout(
      () => dispatch(deletionCredentialEnded()),
      Math.min(MAX_TIMER_MS, Math.max(0, Date.parse(credential.expiresAt) - Date.now())),
    );

    return () => clearTimeout(timer);
  }, [dispatch, credential]);

  // At the deadline cancellation closes; the remaining time is the server's, not the device's.
  const remainingMs =
    status?.scheduled_for && status.can_cancel
      ? Date.parse(status.scheduled_for) - Date.parse(status.server_time)
      : null;

  useEffect(() => {
    if (remainingMs === null || remainingMs > MAX_TIMER_MS) return;

    const timer = setTimeout(recheck, Math.max(0, remainingMs) + 1000);

    return () => clearTimeout(timer);
  }, [remainingMs]);

  useEffect(() => {
    let wasInBackground = false;
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'background') wasInBackground = true;
      else if (next === 'active' && wasInBackground) {
        wasInBackground = false;
        recheck();
      }
    });

    return () => subscription.remove();
  }, []);

  const isPending = status?.state === 'pending' && status.can_cancel;
  const isFinalizing = status?.state === 'finalizing' || (status?.state === 'pending' && !status.can_cancel);
  // Without a known status, a lost answer or a failed check leaves the outcome open.
  const isUncertain =
    !!credential && !query.isFetching && query.isError && !isSessionInvalid(error) && (!!unanswered || !status);

  return {
    account,
    entry,
    status,
    isSessionEnded: !credential,
    isChecking: !!credential && query.isFetching && (!!unanswered || !status),
    isUncertain,
    isPending,
    isFinalizing,
    checkAgain: () => void query.refetch(),
    signInAgain: () => dispatch(signInToManageDeletion()),
    logOut: () => dispatch(deletionManagementLeft()),
  };
};

export default usePendingDeletion;
