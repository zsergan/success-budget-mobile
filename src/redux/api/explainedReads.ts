import type { RootState } from '@redux/Store';

// Whether a read, by its endpoint and the argument it was asked with, is one whose failure is shown in place.
export type ExplainsRead = (endpointName: string, args: unknown) => boolean;

const owners = new Set<ExplainsRead>();

// Returns the cleanup that withdraws the claim.
export const explainReads = (explains: ExplainsRead) => {
  owners.add(explains);

  return () => {
    owners.delete(explains);
  };
};

// Asked when a read fails, so the owners decide on what they show at that moment, not when it was sent.
export const isReadExplained = (state: RootState, queryCacheKey: string | undefined) => {
  const entry = queryCacheKey === undefined ? undefined : state.api.queries[queryCacheKey];
  const endpointName = entry?.endpointName;

  return endpointName !== undefined && [...owners].some((explains) => explains(endpointName, entry?.originalArgs));
};
