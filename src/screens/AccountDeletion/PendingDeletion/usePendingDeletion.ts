import { useEffect, useEffectEvent, useState } from 'react';
import { AppState } from 'react-native';
import { skipToken } from '@reduxjs/toolkit/query';

import type { ErrorResponse } from '@api/dto';
import { ApiErrorCode } from '@api/dto';
import { useAppDispatch, useAppSelector } from '@redux/hooks';
import { accountDeletionApi } from '@redux/state/accountDeletion/api';
import { isCredentialExpired, selectAccountDeletion } from '@redux/state/accountDeletion/selectors';
import {
  deletionCredentialEnded,
  deletionManagementLeft,
  pendingDeletionEntered,
} from '@redux/state/accountDeletion/slice';
import type { DeletionFailure, StatusResult } from '@redux/state/accountDeletion/thunks';
import {
  cancelPendingDeletion,
  checkDeletionStatus,
  finishDeletedAccount,
  signInToManageDeletion,
  submitDeletion,
} from '@redux/state/accountDeletion/thunks';
import { signInNoticeGiven } from '@redux/state/auth/actions';
import { runLaunch } from '@redux/state/launch/thunks';

// How long a finalizing deletion waits between checks.
const FINALIZING_POLL_MS = 5000;

// What the last action left to say: known not sent, refused, throttled. A lost answer shows as checking instead.
export type ActionProblem = 'notSent' | 'notSaved' | 'declined' | 'throttled' | null;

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
  const [running, setRunning] = useState<'cancel' | 'deleteNow' | null>(null);
  const [problem, setProblem] = useState<ActionProblem>(null);
  // Settling a request whose answer was lost: only a status read after it, and answered, does.
  const [reconciling, setReconciling] = useState<'checking' | 'failed' | null>(null);

  const settleCheck = (checked: StatusResult) => {
    const isOpen =
      checked.kind === 'failed' && checked.failure.kind !== 'stale' && checked.failure.kind !== 'sessionEnded';
    setReconciling(isOpen ? 'failed' : null);
  };
  const reconcile = () => {
    setReconciling('checking');
    void dispatch(checkDeletionStatus()).then(settleCheck);
  };

  // A request a previous run left unanswered is settled before anything else is offered.
  const isRestoredUnanswered = useEffectEvent(() => !!unanswered && reconciling === null);
  useEffect(() => {
    if (isRestoredUnanswered()) void dispatch(checkDeletionStatus()).then(settleCheck);
  }, [dispatch, credentialKey]);

  const recheck = useEffectEvent(() => {
    if (!credential) return;
    if (isCredentialExpired(credential.expiresAt)) dispatch(deletionCredentialEnded());
    else void query.refetch();
  });

  useEffect(() => {
    if (isSessionInvalid(error)) dispatch(deletionCredentialEnded());
  }, [dispatch, error]);

  useEffect(() => {
    if (!status || query.isFetching) return;

    if (status.state === 'deleted') void dispatch(finishDeletedAccount());
    else if (status.state === 'active') {
      // Cancelled where this device never got the new session (a lost answer, or elsewhere): signing in continues.
      dispatch(deletionManagementLeft());
      if (account?.email) dispatch(signInNoticeGiven({ email: account.email, kind: 'deletionCancelled' }));
      void dispatch(runLaunch());
    }
  }, [dispatch, status, query.isFetching, account?.email]);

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

  // Being deleted: the server finishes on its own, and the receipt shows once it says so.
  useEffect(() => {
    if (!isFinalizing) return;

    const timer = setInterval(recheck, FINALIZING_POLL_MS);
    return () => clearInterval(timer);
  }, [isFinalizing]);

  const failed = (failure: DeletionFailure) => {
    switch (failure.kind) {
      case 'offline':
        return setProblem('notSent');
      case 'notSaved':
        return setProblem('notSaved');
      case 'declined':
        return setProblem('declined');
      case 'rateLimited':
        return setProblem('throttled');
      case 'unknown':
        // The request stays marked unanswered: the status decides, and nothing is sent again.
        return reconcile();
      default:
        return undefined;
    }
  };

  const cancel = async () => {
    if (running) return;
    setProblem(null);
    setRunning('cancel');
    const result = await dispatch(cancelPendingDeletion());
    setRunning(null);

    if (result.kind === 'failed') failed(result.failure);
  };

  const deleteNow = async () => {
    if (running) return;
    setProblem(null);
    setRunning('deleteNow');
    const result = await dispatch(submitDeletion('immediate'));
    setRunning(null);

    // Delete now answers `deleted`; a finalizing answer still says what is happening.
    if (result.kind === 'answered') {
      if (result.status.state !== 'deleted') dispatch(pendingDeletionEntered('deleting'));
    } else failed(result.failure);
  };
  const isChecking =
    !!credential &&
    (reconciling === 'checking' ||
      (!!unanswered && reconciling === null && running === null) ||
      (query.isFetching && !status));
  // An unanswered request, or no status at all, leaves the outcome open; Cancel and Delete now wait for an answer.
  const isUncertain =
    !!credential &&
    !isChecking &&
    running === null &&
    (reconciling === 'failed' || (!status && query.isError && !isSessionInvalid(error)));

  return {
    account,
    entry,
    status,
    isSessionEnded: !credential,
    isChecking,
    isUncertain,
    isPending,
    isFinalizing,
    running,
    problem,
    cancel,
    deleteNow,
    checkAgain: () => (unanswered || reconciling === 'failed' ? reconcile() : void query.refetch()),
    signInAgain: () => dispatch(signInToManageDeletion()),
    logOut: () => {
      if (!running) dispatch(deletionManagementLeft());
    },
  };
};

export default usePendingDeletion;
