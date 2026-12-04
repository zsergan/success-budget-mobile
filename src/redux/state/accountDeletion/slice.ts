import { createSlice } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';

import { logoutMe } from '../auth/thunks';
import type {
  AccountDeletionState,
  DeletionAccount,
  DeletionCredential,
  DeletionSubmission,
  PendingEntry,
} from './initialState';
import initialState from './initialState';
import type { StoredDeletionSession } from './storage';

const endCredential = (state: AccountDeletionState) => {
  state.credential = null;
  state.unanswered = null;
  state.credentialKey += 1;
};

const cleared = (state: AccountDeletionState): AccountDeletionState => ({
  ...initialState,
  credentialKey: state.credentialKey + 1,
  restoreChecked: state.restoreChecked,
});

const accountDeletionSlice = createSlice({
  name: 'accountDeletion',
  initialState,
  reducers: {
    // A previous run's session, if one was left and has not expired: managing goes on where it stopped.
    deletionSessionRestored: (state, action: PayloadAction<StoredDeletionSession | null>) => {
      state.restoreChecked = true;
      if (!action.payload) return;

      const { account, unanswered, token, expiresAt } = action.payload;
      state.credential = { token, expiresAt };
      state.account = account;
      state.unanswered = unanswered;
      state.screen = 'pending';
      state.entry = 'restored';
      state.credentialKey += 1;
    },
    deletionSessionOpened: (state, action: PayloadAction<DeletionCredential & { account: DeletionAccount }>) => {
      const { account, ...credential } = action.payload;

      state.credential = credential;
      state.account = account;
      state.unanswered = null;
      state.credentialKey += 1;
    },
    // Expired, refused, or used up: managing the deletion needs a fresh sign-in. The screen stays as it was.
    deletionCredentialEnded: (state) => endCredential(state),
    pendingDeletionEntered: (state, action: PayloadAction<PendingEntry>) => {
      state.screen = 'pending';
      state.entry = action.payload;
    },
    deletionSubmitted: (state, action: PayloadAction<DeletionSubmission>) => {
      state.unanswered = action.payload;
    },
    deletionAnswered: (state) => {
      state.unanswered = null;
    },
    deletionCancelled: (state) => {
      endCredential(state);
      state.screen = 'cancelled';
      state.entry = null;
    },
    accountDeleted: (state) => {
      endCredential(state);
      state.screen = 'deleted';
      state.entry = null;
    },
    // Back to the ordinary app or Welcome: nothing of the deletion stays.
    deletionManagementLeft: (state) => cleared(state),
  },
  extraReducers: (builder) => {
    // Scheduling ends the ordinary session on purpose and keeps managing; any other logout ends both.
    builder.addCase(logoutMe.fulfilled, (state, action) => {
      const reason = action.meta.arg?.reason;
      if (reason === 'deletionScheduled' || reason === 'accountDeleted') return;

      return cleared(state);
    });
  },
});

export const {
  deletionSessionRestored,
  deletionSessionOpened,
  deletionCredentialEnded,
  pendingDeletionEntered,
  deletionSubmitted,
  deletionAnswered,
  deletionCancelled,
  accountDeleted,
  deletionManagementLeft,
} = accountDeletionSlice.actions;

export default accountDeletionSlice.reducer;
