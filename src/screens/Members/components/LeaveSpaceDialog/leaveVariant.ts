import type { SpaceMemberRow } from '@api/dto';

export type LeaveVariant =
  | { kind: 'member' }
  // `successor` is null when the roster can't tell: a server from before join dates.
  | { kind: 'owner'; successor: string | null }
  // The only member: leaving deletes the space, which needs another space to exist.
  | { kind: 'deleteSpace' }
  | { kind: 'onlySpace' };

// The server's rule: the remaining member who joined earliest, then the lowest membership id.
export const nextOwnerOf = (memberRows: SpaceMemberRow[], ownUserId: number | undefined): string | null => {
  const others = memberRows.filter((row) => row.type === 'member' && row.user_id !== ownUserId);
  if (others.length === 0 || others.some((row) => !row.joined_at)) return null;

  const [next] = [...others].sort((a, b) => Date.parse(a.joined_at!) - Date.parse(b.joined_at!) || a.id - b.id);

  return next.name?.trim() || next.email;
};

export const leaveVariantOf = ({
  isOwner,
  memberRows,
  ownUserId,
  otherSpaceCount,
}: {
  isOwner: boolean;
  memberRows: SpaceMemberRow[];
  ownUserId: number | undefined;
  otherSpaceCount: number;
}): LeaveVariant => {
  const hasOthers = memberRows.some((row) => row.type === 'member' && row.user_id !== ownUserId);

  if (hasOthers) return isOwner ? { kind: 'owner', successor: nextOwnerOf(memberRows, ownUserId) } : { kind: 'member' };

  return otherSpaceCount > 0 ? { kind: 'deleteSpace' } : { kind: 'onlySpace' };
};
