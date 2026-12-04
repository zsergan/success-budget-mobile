import { createAction } from '@reduxjs/toolkit';
import type { QueryCacheKey } from '@reduxjs/toolkit/query';

import type { AcceptInviteRequest, CreateSpaceRequest, ErrorResponse, SpaceSummary } from '@api/dto';
import { ApiErrorCode } from '@api/dto';
import { baseApi, spaceIdOfArg, spaceTags } from '@redux/api/baseApi';
import type { AppThunk } from '@redux/Store';
import { memberApi } from '../member/api';
import { selectProfileId } from '../profile/selectors';
import { submitSpaceCreation } from '../spaceCreation/thunks';
import { spaceApi } from './api';
import { pickFallbackSpaceId, selectSpaces } from './selectors';

export const spaceSelected = createAction('space/selected', (spaceId: number | null) => ({
  payload: { spaceId, selectedAt: Date.now() },
}));

// The only way `currentSpaceId` should change. Selecting the space that's
// already active is a deliberate no-op: it must not reset forms/dialogs.
export const activateSpace =
  (spaceId: number | null): AppThunk =>
  (dispatch, getState) => {
    if (spaceId === getState().space.currentSpaceId) return;

    dispatch(spaceSelected(spaceId));
  };

// A return to a screen or the app asks again for the space's data at most this often.
export const SPACE_REFRESH_AFTER_MS = 30_000;

export const spaceDataRefreshed = createAction<number>('space/dataRefreshed');

// Other members' changes reach this device only through new requests. Every resource a transaction touches is
// asked for again through its tags; Stats starts a new cycle with a new as_of from the same tags.
export const refreshSpaceData =
  ({ force = false }: { force?: boolean } = {}): AppThunk =>
  (dispatch, getState) => {
    const { currentSpaceId, refreshedAt } = getState().space;
    const now = Date.now();
    if (currentSpaceId === null || (!force && now - refreshedAt < SPACE_REFRESH_AFTER_MS)) return;

    dispatch(spaceDataRefreshed(now));
    dispatch(baseApi.util.invalidateTags(spaceTags(currentSpaceId, 'Transactions', 'Limits', 'Categories', 'Members')));
  };

export const spaceAccessLost = createAction<{ spaceId: number }>('space/accessLost');

// Leaves no space selected, so nothing of another space shows as if nothing had happened; choosing one ends it.
export const currentSpaceLost = createAction('space/currentLost', (space: { id: number; name: string }) => ({
  payload: { space, lostAt: Date.now() },
}));

// The selected space is gone: its data and open flows go, and the app says so instead of switching on its own.
export const loseCurrentSpace =
  (spaceId: number, name: string): AppThunk =>
  (dispatch) => {
    dispatch(dropSpaceData(spaceId));
    dispatch(currentSpaceLost({ id: spaceId, name }));
  };

// Nothing cached for a space the user no longer belongs to stays, and its open transaction ends.
export const dropSpaceData =
  (spaceId: number): AppThunk =>
  (dispatch, getState) => {
    dispatch(spaceAccessLost({ spaceId }));

    Object.entries(getState()[baseApi.reducerPath].queries).forEach(([queryCacheKey, entry]) => {
      if (spaceIdOfArg(entry?.originalArgs) === spaceId) {
        dispatch(baseApi.internalActions.removeQueryResult({ queryCacheKey: queryCacheKey as QueryCacheKey }));
      }
    });
  };

// The server refused the space itself (the user was removed, or it was deleted): its open flow and data go at once,
// without waiting for the spaces list to load again. Losing the selected one opens Space access lost.
export const loseSpaceAccess =
  (spaceId: number): AppThunk =>
  (dispatch, getState) => {
    const lost = selectSpaces(getState()).find(({ id }) => id === spaceId);

    if (getState().space.currentSpaceId === spaceId) dispatch(loseCurrentSpace(spaceId, lost?.name ?? ''));
    else dispatch(dropSpaceData(spaceId));
    dispatch(
      spaceApi.util.updateQueryData('getSpaces', undefined, (spaces) => spaces.filter(({ id }) => id !== spaceId)),
    );
    dispatch(spaceApi.util.invalidateTags(['Spaces']));
  };

// A request that outlived a logout must not select a space for the next session.

export const createSpaceAndSelect =
  (data: CreateSpaceRequest): AppThunk<Promise<SpaceSummary>> =>
  async (dispatch, getState) => {
    const { sessionKey } = getState().auth;
    const space = await dispatch(submitSpaceCreation(data));

    if (getState().auth.sessionKey === sessionKey) {
      dispatch(activateSpace(space.id));
    }

    return space;
  };

// A repeat whose answer was lost, or a membership from before, answers 409 with the space: joined either way.
export const acceptInviteAndSelect =
  (request: AcceptInviteRequest): AppThunk<Promise<{ spaceId: number }>> =>
  async (dispatch, getState) => {
    const { sessionKey } = getState().auth;
    let spaceId: number;

    try {
      ({ id: spaceId } = await dispatch(memberApi.endpoints.acceptInvite.initiate(request, { track: false })).unwrap());
    } catch (error) {
      const { code, spaceId: memberOf, isStale } = (error ?? {}) as Partial<ErrorResponse>;
      if (isStale || code !== ApiErrorCode.SPACE_ALREADY_MEMBER || memberOf === undefined) throw error;

      dispatch(spaceApi.util.invalidateTags(['Spaces']));
      spaceId = memberOf;
    }

    if (getState().auth.sessionKey === sessionKey) {
      dispatch(activateSpace(spaceId));
    }

    return { spaceId };
  };

// Resolves `movedOff: true` when it switched the user off the space they
// left; false when they had already switched away (or logged out) meanwhile.
export const leaveCurrentSpace = (): AppThunk<Promise<{ movedOff: boolean }>> => async (dispatch, getState) => {
  const { space, auth } = getState();
  const spaceId = space.currentSpaceId;
  const userId = selectProfileId(getState());

  if (spaceId === null || userId === undefined) {
    throw new Error('Could not leave this space. Please try again.');
  }

  // Taken before the request: its success invalidates (and may evict) the cached list.
  const remaining = selectSpaces(getState()).filter(({ id }) => id !== spaceId);

  await dispatch(memberApi.endpoints.leaveSpace.initiate({ spaceId, userId }, { track: false })).unwrap();

  const after = getState();

  if (after.auth.sessionKey !== auth.sessionKey || after.space.currentSpaceId !== spaceId) {
    return { movedOff: false };
  }

  dispatch(activateSpace(pickFallbackSpaceId(remaining)));

  return { movedOff: true };
};
