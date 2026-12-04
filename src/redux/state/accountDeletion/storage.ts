import * as SecureStore from 'expo-secure-store';

import type { AppListener, RootState } from '@redux/Store';
import { DELETION_SESSION_KEY } from '@shared/constants';
import type { AccountDeletionState, DeletionAccount, DeletionCredential, DeletionSubmission } from './initialState';

// What survives a restart: the session, whom it is for, and a request still waiting for its answer. Kept only while
// the deletion is being managed or a destructive request is unanswered; never the ordinary session's token.
export interface StoredDeletionSession extends DeletionCredential {
  account: DeletionAccount;
  unanswered: DeletionSubmission | null;
}

export const deletionSnapshot = ({
  credential,
  account,
  screen,
  unanswered,
}: AccountDeletionState): StoredDeletionSession | null =>
  credential && account && (screen === 'pending' || unanswered) ? { ...credential, account, unanswered } : null;

let lastWrite: Promise<unknown> = Promise.resolve();

export const persistDeletionSession = (snapshot: StoredDeletionSession | null): Promise<boolean> => {
  const text = snapshot && JSON.stringify(snapshot);
  const saved = lastWrite
    .then(() =>
      text ? SecureStore.setItemAsync(DELETION_SESSION_KEY, text) : SecureStore.deleteItemAsync(DELETION_SESSION_KEY),
    )
    .then(
      () => true,
      () => false,
    );

  lastWrite = saved;

  return saved;
};

const SUBMISSIONS: (DeletionSubmission | null)[] = ['seven_days', 'immediate', 'cancel', null];

const isStored = (value: unknown): value is StoredDeletionSession => {
  const stored = value as Partial<StoredDeletionSession> | null;
  const account = stored?.account as Partial<DeletionAccount> | undefined;

  return (
    typeof stored?.token === 'string' &&
    typeof stored.expiresAt === 'string' &&
    typeof account?.email === 'string' &&
    SUBMISSIONS.includes(stored.unanswered ?? null)
  );
};

// An unreadable or malformed entry counts as none: the ordinary launch decides then.
export const readDeletionSession = async (): Promise<StoredDeletionSession | null> => {
  try {
    const stored: unknown = JSON.parse((await SecureStore.getItemAsync(DELETION_SESSION_KEY)) ?? 'null');

    return isStored(stored)
      ? {
          ...stored,
          account: {
            email: stored.account.email,
            name: stored.account.name ?? null,
            userId: stored.account.userId ?? null,
          },
          unanswered: stored.unanswered ?? null,
        }
      : null;
  } catch {
    return null;
  }
};

const serialized = (state: RootState) => JSON.stringify(deletionSnapshot(state.accountDeletion));

// Storage follows the snapshot, so a session that ends, is used up or is logged out of leaves the device at once.
export const startDeletionSessionPersistence = (listener: AppListener) => {
  listener.startListening({
    predicate: (_action, current, previous) =>
      current.accountDeletion !== previous.accountDeletion && serialized(current) !== serialized(previous),
    effect: (_action, { getState }) => {
      void persistDeletionSession(deletionSnapshot(getState().accountDeletion));
    },
  });
};
