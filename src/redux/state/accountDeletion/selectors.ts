import type { RootState } from '@redux/Store';

export const selectAccountDeletion = (state: RootState) => state.accountDeletion;

// The app is replaced by deletion management or its outcome.
export const selectIsRestricted = (state: RootState) => state.accountDeletion.screen !== null;

export const isCredentialExpired = (expiresAt: string, now = Date.now()) => Date.parse(expiresAt) <= now;
