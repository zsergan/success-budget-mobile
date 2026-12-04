import * as SecureStore from 'expo-secure-store';

import { DELETED_ACCOUNT_CLEANUP_KEY } from '@shared/constants';
import { removeStoredPendingWrites } from '../pendingWrite/storage';
import { persistActiveSpace } from '../space/storage';
import { removeStoredSpaceCreation } from '../spaceCreation/storage';

const isUserId = (value: unknown): value is number => Number.isInteger(value) && (value as number) > 0;

// The deleted accounts whose stored data is not known to be gone yet, so a launch can finish what a failed or
// interrupted removal left. Updates go out one after another.
let lastUpdate: Promise<unknown> = Promise.resolve();

const updateMarked = (change: (ids: number[]) => number[]): Promise<boolean> => {
  const updated = lastUpdate
    .then(async () => {
      const text = await SecureStore.getItemAsync(DELETED_ACCOUNT_CLEANUP_KEY);
      let stored: unknown = [];
      try {
        stored = text === null ? [] : JSON.parse(text);
      } catch {
        // A malformed list names no account.
      }
      const ids = change(Array.isArray(stored) ? stored.filter(isUserId) : []);

      await (ids.length > 0
        ? SecureStore.setItemAsync(DELETED_ACCOUNT_CLEANUP_KEY, JSON.stringify(ids))
        : SecureStore.deleteItemAsync(DELETED_ACCOUNT_CLEANUP_KEY));
    })
    .then(
      () => true,
      () => false,
    );

  lastUpdate = updated;

  return updated;
};

export const markDeletedAccount = (userId: number) =>
  updateMarked((ids) => (ids.includes(userId) ? ids : [...ids, userId]));

// The account's saved space, unfinished space creation and unsent writes, each removed behind the saves already
// queued for it. The account stays marked until all of them are gone.
export const removeDeletedAccountData = async (userId: number): Promise<boolean> => {
  const removed = await Promise.all([
    persistActiveSpace(userId, null),
    removeStoredSpaceCreation(userId),
    removeStoredPendingWrites(userId),
  ]);
  if (!removed.every(Boolean)) return false;

  await updateMarked((ids) => ids.filter((id) => id !== userId));

  return true;
};

// What an earlier run could not remove; an account whose data still can't be removed stays marked for the next one.
export const retryDeletedAccountCleanup = async (): Promise<void> => {
  let ids: number[] = [];
  try {
    const stored: unknown = JSON.parse((await SecureStore.getItemAsync(DELETED_ACCOUNT_CLEANUP_KEY)) ?? '[]');
    ids = Array.isArray(stored) ? stored.filter(isUserId) : [];
  } catch {
    return;
  }

  await Promise.all(ids.map(removeDeletedAccountData));
};
