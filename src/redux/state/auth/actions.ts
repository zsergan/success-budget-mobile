import { createAction } from '@reduxjs/toolkit';

import type { SignInNotice } from '@shared/types';

// Sign Up was left: a registration still on its way no longer decides which address gets verified.
export const registrationAbandoned = createAction('auth/registrationAbandoned');

// Verify Email was left: a verification still waiting for its answer no longer signs in.
export const verificationAbandoned = createAction('auth/verificationAbandoned');

// The server accepted the code and the token is about to be saved: from here the session is established whole.
export const verificationCommitStarted = createAction<string>('auth/verificationCommitStarted');

// Cancelling a pending deletion returned a new session; its token is already saved.
export const deletionCancelSessionStarted = createAction<string>('auth/deletionCancelSessionStarted');

// Sign In opens with this notice and address, e.g. when a deletion session ended.
export const signInNoticeGiven = createAction<SignInNotice>('auth/signInNoticeGiven');

// Sign In has shown the notice the app signed out with.
export const signInNoticeTaken = createAction('auth/signInNoticeTaken');
