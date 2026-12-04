import * as SecureStore from 'expo-secure-store';

import type { AccountDeletionMode, AccountDeletionStatus, ErrorResponse } from '@api/dto';
import { ApiErrorCode } from '@api/dto';
import type { AppThunk } from '@redux/Store';
import { AUTH_TOKEN_KEY } from '@shared/constants';
import { isConfirmedOffline } from '@shared/utils/network';
import { deletionCancelSessionStarted, signInNoticeGiven } from '../auth/actions';
import { logoutMe } from '../auth/thunks';
import { accountDeletionApi } from './api';
import { markDeletedAccount, removeDeletedAccountData } from './cleanup';
import type { DeletionAccount, PendingEntry } from './initialState';
import { isCredentialExpired } from './selectors';
import {
  accountDeleted,
  deletionAnswered,
  deletionCancelled,
  deletionCredentialEnded,
  deletionManagementLeft,
  deletionSessionOpened,
  deletionSubmitted,
  localCleanupSettled,
  pendingDeletionEntered,
} from './slice';
import { deletionSnapshot, persistDeletionSession } from './storage';

// Waiting for deletion or being deleted: the account has no ordinary access.
export const isPendingState = (status: AccountDeletionStatus) =>
  status.state === 'pending' || status.state === 'finalizing';

export type DeletionFailure =
  // Known not to have been sent: retry sends it.
  | { kind: 'offline' }
  // Sent, no answer: only the status can tell what happened.
  | { kind: 'unknown' }
  // The deletion session expired or was ended: managing needs a fresh sign-in.
  | { kind: 'sessionEnded' }
  | { kind: 'rateLimited'; retryAt?: number }
  // A definite refusal.
  | { kind: 'declined'; error: ErrorResponse }
  // The session, the credential or the app moved on before the answer; nothing to show.
  | { kind: 'stale' }
  // What it would leave to reconcile could not be saved on the device first, so nothing was sent.
  | { kind: 'notSaved' };

const failureOf = (error: ErrorResponse, now = Date.now()): DeletionFailure => {
  if (error.isStale || error.transport === 'canceled') return { kind: 'stale' };
  if (error.statusCode === 0) return { kind: 'unknown' };
  if (error.code === ApiErrorCode.ACCOUNT_DELETION_SESSION_INVALID) return { kind: 'sessionEnded' };
  if (error.statusCode === 429) {
    return { kind: 'rateLimited', retryAt: error.retryAfterMs === undefined ? undefined : now + error.retryAfterMs };
  }

  return { kind: 'declined', error };
};

const upsertStatus =
  (key: number, status: AccountDeletionStatus): AppThunk<Promise<unknown>> =>
  (dispatch) =>
    dispatch(accountDeletionApi.util.upsertQueryData('getDeletionStatus', { key }, status));

export type OpenSessionResult =
  { kind: 'opened'; status: AccountDeletionStatus } | { kind: 'failed'; error: ErrorResponse };

// Checks the email and password and holds the deletion session it returns. A wrong password is a 400, so a signed-in
// app stays signed in.
export const openDeletionSession =
  ({ password, account }: { password: string; account: DeletionAccount }): AppThunk<Promise<OpenSessionResult>> =>
  async (dispatch, getState) => {
    const { sessionKey } = getState().auth;
    const result = await dispatch(
      accountDeletionApi.endpoints.createDeletionSession.initiate({ email: account.email, password }, { track: false }),
    );

    if (getState().auth.sessionKey !== sessionKey) {
      return { kind: 'failed', error: { ...(result.error ?? {}), isStale: true } as ErrorResponse };
    }
    if (result.error) return { kind: 'failed', error: result.error as ErrorResponse };

    const { deletion_token: token, expires_at: expiresAt, user_id: userId, status } = result.data;

    dispatch(deletionSessionOpened({ token, expiresAt, account: { ...account, userId: userId ?? account.userId } }));
    await dispatch(upsertStatus(getState().accountDeletion.credentialKey, status));

    return { kind: 'opened', status };
  };

// The app makes way for deletion management: an ordinary session still open ends, its caches with it, and the
// status this session already knows is kept for the screen.
export const enterPendingDeletion =
  (entry: PendingEntry, status: AccountDeletionStatus): AppThunk<Promise<void>> =>
  async (dispatch, getState) => {
    dispatch(pendingDeletionEntered(entry));
    if (getState().auth.isSignedIn) await dispatch(logoutMe({ reason: 'deletionScheduled' }));
    else {
      // Whatever an earlier run left of the ordinary session no longer works for a pending account.
      try {
        await SecureStore.deleteItemAsync(AUTH_TOKEN_KEY);
      } catch {
        // The launch reads it again and finds no usable session either way.
      }
    }
    await dispatch(upsertStatus(getState().accountDeletion.credentialKey, status));
  };

// A sign-in that answered `ACCOUNT_DELETION_PENDING`: the same email and password open deletion management.
export const managePendingDeletion =
  ({
    email,
    password,
    entry,
  }: {
    email: string;
    password: string;
    entry: PendingEntry;
  }): AppThunk<Promise<OpenSessionResult | { kind: 'notPending' }>> =>
  async (dispatch) => {
    const opened = await dispatch(openDeletionSession({ password, account: { email, name: null, userId: null } }));
    if (opened.kind !== 'opened') return opened;

    // Deleted since the sign-in answered: the receipt is anonymous, so the account comes from the session's `user_id`.
    if (opened.status.state === 'deleted') {
      await dispatch(finishDeletedAccount());
      return opened;
    }
    // Cancelled since the sign-in answered: this session has nothing to manage.
    if (!isPendingState(opened.status)) {
      dispatch(deletionManagementLeft());
      return { kind: 'notPending' };
    }

    await dispatch(enterPendingDeletion(entry, opened.status));

    return opened;
  };

// The session to send with, or nothing once it has ended: an expired one is ended here, before any request.
const usableKey = (): AppThunk<number | null> => (dispatch, getState) => {
  const { credential, credentialKey } = getState().accountDeletion;

  if (credential && !isCredentialExpired(credential.expiresAt)) return credentialKey;
  if (credential) dispatch(deletionCredentialEnded());

  return null;
};

// What a destructive request leaves to reconcile, the account to clean up after included, is on the device before it
// is sent; when that can't be saved, nothing is sent.
const markSubmitted =
  (submission: AccountDeletionMode | 'cancel'): AppThunk<Promise<boolean>> =>
  async (dispatch, getState) => {
    dispatch(deletionSubmitted(submission));
    if (await persistDeletionSession(deletionSnapshot(getState().accountDeletion))) return true;

    dispatch(deletionAnswered());
    return false;
  };

export type StatusResult =
  { kind: 'known'; status: AccountDeletionStatus } | { kind: 'failed'; failure: DeletionFailure };

// The authoritative answer for this session from a read started now: never what is cached, and never a read already
// on its way (RTK Query joins one), which may predate the request this check settles.
export const checkDeletionStatus = (): AppThunk<Promise<StatusResult>> => async (dispatch, getState) => {
  const key = dispatch(usableKey());
  if (key === null) return { kind: 'failed', failure: { kind: 'sessionEnded' } };

  const since = Date.now();
  const read = () =>
    dispatch(
      accountDeletionApi.endpoints.getDeletionStatus.initiate({ key }, { forceRefetch: true, subscribe: false }),
    );
  let result = await read();
  if (getState().accountDeletion.credentialKey === key && (result.startedTimeStamp ?? since) < since) {
    result = await read();
  }

  if (getState().accountDeletion.credentialKey !== key) return { kind: 'failed', failure: { kind: 'stale' } };
  if (result.isError || !result.data) {
    const failure = failureOf((result.error ?? {}) as ErrorResponse);
    if (failure.kind === 'sessionEnded') dispatch(deletionCredentialEnded());

    return { kind: 'failed', failure };
  }

  dispatch(deletionAnswered());

  return { kind: 'known', status: result.data };
};

export type SubmitResult =
  { kind: 'answered'; status: AccountDeletionStatus } | { kind: 'failed'; failure: DeletionFailure };

// Sent once per press with this session as its operation identifier; a repeat of the same mode never moves the
// deadline, so Retry after a known refusal is safe. A lost answer is never sent again: the status tells.
export const submitDeletion =
  (mode: AccountDeletionMode): AppThunk<Promise<SubmitResult>> =>
  async (dispatch, getState) => {
    const key = dispatch(usableKey());
    if (key === null) return { kind: 'failed', failure: { kind: 'sessionEnded' } };
    if (await isConfirmedOffline()) return { kind: 'failed', failure: { kind: 'offline' } };

    // Whom to clean up after is learned while the account still exists; a server that doesn't say is not asked again.
    if (getState().accountDeletion.account?.userId == null) {
      const checked = await dispatch(checkDeletionStatus());
      if (getState().accountDeletion.credentialKey !== key) return { kind: 'failed', failure: { kind: 'stale' } };
      if (checked.kind === 'failed') {
        const { failure } = checked;
        return { kind: 'failed', failure: failure.kind === 'unknown' ? { kind: 'offline' } : failure };
      }
    }

    if (!(await dispatch(markSubmitted(mode)))) return { kind: 'failed', failure: { kind: 'notSaved' } };
    if (getState().accountDeletion.credentialKey !== key) return { kind: 'failed', failure: { kind: 'stale' } };

    const result = await dispatch(
      accountDeletionApi.endpoints.requestDeletion.initiate({ key, mode }, { track: false }),
    );

    if (getState().accountDeletion.credentialKey !== key) return { kind: 'failed', failure: { kind: 'stale' } };
    if (result.error) {
      const failure = failureOf(result.error as ErrorResponse);

      if (failure.kind === 'sessionEnded') dispatch(deletionCredentialEnded());
      else if (failure.kind !== 'unknown') dispatch(deletionAnswered());

      return { kind: 'failed', failure };
    }

    dispatch(deletionAnswered());
    await dispatch(upsertStatus(key, result.data));

    return { kind: 'answered', status: result.data };
  };

export type CancelResult =
  | { kind: 'cancelled' }
  // Nothing to cancel any more (already active, or the deadline passed): the status says which.
  | { kind: 'notCancellable'; status: AccountDeletionStatus | null }
  | { kind: 'failed'; failure: DeletionFailure };

// A new ordinary session from the cancellation, saved before the app uses it; old tokens stay invalid.
const startCancelledSession =
  (token: string): AppThunk<Promise<boolean>> =>
  async (dispatch) => {
    try {
      await SecureStore.setItemAsync(AUTH_TOKEN_KEY, token);
    } catch {
      return false;
    }

    dispatch(deletionCancelled());
    dispatch(deletionCancelSessionStarted(token));

    return true;
  };

export const cancelPendingDeletion = (): AppThunk<Promise<CancelResult>> => async (dispatch, getState) => {
  const key = dispatch(usableKey());
  if (key === null) return { kind: 'failed', failure: { kind: 'sessionEnded' } };
  if (await isConfirmedOffline()) return { kind: 'failed', failure: { kind: 'offline' } };

  if (!(await dispatch(markSubmitted('cancel')))) return { kind: 'failed', failure: { kind: 'notSaved' } };
  if (getState().accountDeletion.credentialKey !== key) return { kind: 'failed', failure: { kind: 'stale' } };

  const result = await dispatch(accountDeletionApi.endpoints.cancelDeletion.initiate({ key }, { track: false }));

  if (getState().accountDeletion.credentialKey !== key) return { kind: 'failed', failure: { kind: 'stale' } };
  if (result.error) {
    const error = result.error as ErrorResponse;

    if (
      error.code === ApiErrorCode.ACCOUNT_DELETION_NOT_PENDING ||
      error.code === ApiErrorCode.ACCOUNT_DELETION_CANCEL_CLOSED
    ) {
      dispatch(deletionAnswered());
      const checked = await dispatch(checkDeletionStatus());

      return { kind: 'notCancellable', status: checked.kind === 'known' ? checked.status : null };
    }

    const failure = failureOf(error);
    if (failure.kind === 'sessionEnded') dispatch(deletionCredentialEnded());
    else if (failure.kind !== 'unknown') dispatch(deletionAnswered());

    return { kind: 'failed', failure };
  }

  // A retry of this session's cancellation answers the same way, so a token that couldn't be saved is asked again.
  if (!(await dispatch(startCancelledSession(result.data.access_token)))) {
    dispatch(deletionAnswered());
    return { kind: 'failed', failure: { kind: 'unknown' } };
  }

  return { kind: 'cancelled' };
};

// The server confirmed the account is gone: credentials, caches, the pending invitation and its stored data all go.
// The data is removed after the session ends, so no save follows; it stays marked for the next launch until it's gone.
export const finishDeletedAccount = (): AppThunk<Promise<void>> => async (dispatch, getState) => {
  const userId = getState().accountDeletion.account?.userId ?? null;
  const isMarked = userId !== null && (await markDeletedAccount(userId));

  dispatch(accountDeleted());
  await dispatch(logoutMe({ reason: 'accountDeleted' }));

  if (userId === null) {
    dispatch(localCleanupSettled('unidentified'));
    return;
  }
  const isRemoved = await removeDeletedAccountData(userId);
  dispatch(localCleanupSettled(isRemoved ? 'done' : isMarked ? 'retrying' : 'failed'));
};

export type SettledDeletion = 'pending' | 'deleted' | 'active';

// Follows what the server reports after a request (or a check of a lost one): the deleted account's receipt, the
// pending screen, or, still active, nothing applied.
export const settleDeletion =
  (mode: AccountDeletionMode, status: AccountDeletionStatus): AppThunk<Promise<SettledDeletion>> =>
  async (dispatch) => {
    if (status.state === 'deleted') {
      await dispatch(finishDeletedAccount());
      return 'deleted';
    }
    if (!isPendingState(status)) return 'active';

    await dispatch(enterPendingDeletion(mode === 'immediate' ? 'deleting' : 'scheduled', status));
    return 'pending';
  };

// Managing needs a fresh deletion session: Sign In opens with the address, and a pending account comes back here.
export const signInToManageDeletion = (): AppThunk => (dispatch, getState) => {
  const email = getState().accountDeletion.account?.email;

  dispatch(deletionManagementLeft());
  if (email) dispatch(signInNoticeGiven({ email, kind: 'sessionEnded' }));
};
