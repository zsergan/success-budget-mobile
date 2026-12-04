import type { AccountDeletionMode } from '@api/dto';

// The deletion session: short-lived, scoped to deletion management, never an ordinary signed-in session.
export interface DeletionCredential {
  token: string;
  expiresAt: string;
}

// Who the deletion is about, as far as this device knows: a sign-in to a pending account knows only the address.
export interface DeletionAccount {
  email: string;
  name: string | null;
  userId: number | null;
}

// The full-screen mode that replaces the app: a pending deletion, a cancelled one, or a completed one.
export type DeletionScreen = 'pending' | 'cancelled' | 'deleted';

// Why the pending screen opened, for what it says first.
// `deleting`: Delete now was accepted and the server is still removing the account.
export type PendingEntry = 'scheduled' | 'deleting' | 'signIn' | 'recovered' | 'restored';

export type DeletionSubmission = AccountDeletionMode | 'cancel';

// The deleted account's data on this device: removed, left for the next launch, not removable, or not identifiable
// (a session an older build saved without the account, already deleted).
export type LocalCleanup = 'done' | 'retrying' | 'failed' | 'unidentified';

export interface AccountDeletionState {
  // Bumped whenever the credential changes or ends: a request captures it, and an answer for another one is ignored.
  credentialKey: number;
  credential: DeletionCredential | null;
  account: DeletionAccount | null;
  screen: DeletionScreen | null;
  entry: PendingEntry | null;
  // A destructive request sent whose answer has not come: only the status can tell what happened.
  unanswered: DeletionSubmission | null;
  // The session a previous run left on the device has been looked for: once per app run.
  restoreChecked: boolean;
  localCleanup: LocalCleanup | null;
}

const initialState: AccountDeletionState = {
  credentialKey: 0,
  credential: null,
  account: null,
  screen: null,
  entry: null,
  unanswered: null,
  restoreChecked: false,
  localCleanup: null,
};

export default initialState;
