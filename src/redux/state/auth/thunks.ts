import * as SecureStore from 'expo-secure-store';

import type { ErrorResponse, LoginPayload, RegisterPayload, VerifyEmailPayload } from '@api/dto';
import { isConfirmationAlreadyRequested, login, register, verifyEmail } from '@api/auth.api';
import { AUTH_TOKEN_KEY } from '@shared/constants';
import { getRejectValue } from '@api/errors';
import { createAppAsyncThunk } from '@redux/createAppAsyncThunk';
import type { SignInNotice } from '@shared/types';
import { verificationCommitStarted } from './actions';

export const registerMe = createAppAsyncThunk('auth/registerMe', async (payload: RegisterPayload, thunkAPI) => {
  try {
    const { email } = await register(payload);

    return { email };
  } catch (error: unknown) {
    const rejectValue = getRejectValue(error);

    // The account exists and its code is on the way, so this sign-up continues to verification.
    if (isConfirmationAlreadyRequested(rejectValue)) {
      return { email: payload.email };
    }

    return thunkAPI.rejectWithValue(rejectValue);
  }
});

export type VerifyEmailRejection =
  | { reason: 'api'; error: ErrorResponse }
  // The screen was left, or a newer attempt started, before the server answered.
  | { reason: 'abandoned' }
  // The server verified the email, but this device could not save the session.
  | { reason: 'sessionNotSaved' };

export const verifyEmailMe = createAppAsyncThunk.withTypes<{ rejectValue: VerifyEmailRejection }>()(
  'auth/verifyEmailMe',
  async (payload: VerifyEmailPayload, thunkAPI) => {
    let accessToken: string;

    try {
      accessToken = await verifyEmail(payload);
    } catch (error: unknown) {
      return thunkAPI.rejectWithValue({ reason: 'api', error: getRejectValue(error) });
    }

    if (thunkAPI.getState().auth.verification?.requestId !== thunkAPI.requestId) {
      return thunkAPI.rejectWithValue({ reason: 'abandoned' });
    }

    thunkAPI.dispatch(verificationCommitStarted(thunkAPI.requestId));

    try {
      await SecureStore.setItemAsync(AUTH_TOKEN_KEY, accessToken);
    } catch {
      return thunkAPI.rejectWithValue({ reason: 'sessionNotSaved' });
    }

    return accessToken;
  },
);

export const loginMe = createAppAsyncThunk('auth/loginMe', async (payload: LoginPayload, thunkAPI) => {
  try {
    const accessToken = await login(payload);

    if (accessToken) {
      await SecureStore.setItemAsync(AUTH_TOKEN_KEY, accessToken);
    }

    return accessToken;
  } catch (error: unknown) {
    return thunkAPI.rejectWithValue(getRejectValue(error));
  }
});

// `accountSwitch`: the user signs out to answer a pending invitation with another account. `sessionExpired`: the server
// ended the session. `passwordChanged`: a change ended every session. `deletionScheduled`: the account now waits for
// deletion, managed apart. None of these is the user leaving, so a pending invitation outlives them; `accountDeleted`
// leaves nothing of the account.
export interface LogoutOptions {
  reason?: 'accountSwitch' | 'sessionExpired' | 'passwordChanged' | 'deletionScheduled' | 'accountDeleted';
  notice?: SignInNotice;
}

export const logoutMe = createAppAsyncThunk('auth/logoutMe', async (_options: LogoutOptions | undefined) => {
  try {
    await SecureStore.deleteItemAsync(AUTH_TOKEN_KEY);
  } catch {
    // Logout must still clear the session even if the storage delete fails.
  }
});

// Rejects when the storage itself fails: a saved session may still be there, so it is read again, not dropped.
export const readStoredSession = createAppAsyncThunk('auth/readStoredSession', (_: { attempt: number }) =>
  SecureStore.getItemAsync(AUTH_TOKEN_KEY),
);
