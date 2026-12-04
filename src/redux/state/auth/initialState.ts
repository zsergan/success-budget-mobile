import type { SignInNotice } from '@shared/types';

interface AuthState {
  // The session saved on this device: still being read, unreadable, or read (whether or not one was saved).
  storedSession: 'reading' | 'failed' | 'read';
  // The one read allowed to settle storedSession; any other answer, however late, changes nothing.
  storedSessionRead: { requestId: string; attempt: number } | null;
  isSignedIn: boolean;
  userToken: string | null;
  userEmail: string | null;
  // The one registration allowed to set userEmail; any other answer, however late, changes nothing.
  registrationRequestId: string | null;
  // The one verification allowed to sign in. Once it is committing its session, leaving the screen no longer ends it.
  verification: { requestId: string; isCommitting: boolean } | null;
  // Bumped whenever the session ends; captured before a request to tell later
  // whether the session that sent it is still active.
  sessionKey: number;
  // What Sign In says after the app signed out on its own, until it is shown.
  signInNotice: SignInNotice | null;
  // A session restored by cancelling a deletion: writes left from before are shown, never sent on their own.
  holdsPendingWrites: boolean;
}

const initialState: AuthState = {
  storedSession: 'reading',
  storedSessionRead: null,
  isSignedIn: false,
  userToken: null,
  userEmail: null,
  registrationRequestId: null,
  verification: null,
  sessionKey: 0,
  signInNotice: null,
  holdsPendingWrites: false,
};

export default initialState;
