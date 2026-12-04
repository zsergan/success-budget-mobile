import { createSelector } from '@reduxjs/toolkit';

import type { Space } from '@api/dto';
import type { RootState } from '@redux/Store';
import { SpaceType } from '@shared/enums';
import { spaceApi } from './api';

const EMPTY_SPACES: Space[] = [];

export const selectCurrentSpaceId = (state: RootState) => state.space.currentSpaceId;

export const selectSpacesResult = spaceApi.endpoints.getSpaces.select();

export const selectSpaces = (state: RootState) => selectSpacesResult(state).data ?? EMPTY_SPACES;

// One code per space of the signed-in account, for ranking suggestions; empty before sign-in, since a logout clears
// the cache.
export const selectAccountSpaceCurrencyCodes = createSelector(selectSpaces, (spaces) =>
  spaces.map((space) => space.currency.code),
);

export const selectCurrentSpace = createSelector(selectSpaces, selectCurrentSpaceId, (spaces, currentSpaceId) =>
  spaces.find((space) => space.id === currentSpaceId),
);

// One person's space: its lists leave the ordinary "You" unsaid, and it has no assignment breakdown.
export const selectIsPersonalSpace = createSelector(
  selectCurrentSpace,
  (currentSpace) => currentSpace?.type === SpaceType.PERSONAL,
);

export const selectCurrentSpaceCurrencyCode = createSelector(
  selectCurrentSpace,
  (currentSpace) => currentSpace?.currency.code,
);

export const pickFallbackSpaceId = (spaces: Pick<Space, 'id' | 'type'>[]): number | null => {
  if (spaces.length === 0) return null;

  const personalSpace = spaces.find((space) => space.type === SpaceType.PERSONAL);

  if (personalSpace) return personalSpace.id;

  // Lowest id so the pick doesn't depend on the backend's ordering.
  return spaces.reduce((lowest, space) => (space.id < lowest.id ? space : lowest)).id;
};
