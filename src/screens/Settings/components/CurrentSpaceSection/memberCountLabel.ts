import type { Space } from '@api/dto';

// The count comes with the space; one person is "Only you", whatever the space's type.
export const memberCountLabel = (space: Pick<Space, 'member_count'>) => {
  const count = space.member_count;
  if (typeof count !== 'number' || count < 1) return 'count unavailable';

  return count === 1 ? 'Only you' : `${count} people`;
};

interface CategoryCounts {
  active: number;
  archived: number;
}

// An unloaded list is never read as zero categories.
export const categoriesLabel = (counts: CategoryCounts | undefined, isLoading: boolean) => {
  if (counts) return `${counts.active} active · ${counts.archived} archived`;

  return isLoading ? 'Loading…' : 'Count unavailable';
};
