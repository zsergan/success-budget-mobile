import type { SpaceMember, SpaceMemberRow } from '@api/dto';
import { leaveVariantOf, nextOwnerOf } from './leaveVariant';

const member = (id: number, userId: number, name: string | null, joinedAt?: string | null): SpaceMemberRow => ({
  type: 'member',
  id,
  user_id: userId,
  name,
  email: `user${userId}@example.com`,
  role: userId === 7 ? 'owner' : 'member',
  can_remove: false,
  joined_at: joinedAt,
});

const invitation: SpaceMember = {
  type: 'invite',
  id: 1,
  user_id: null,
  name: null,
  role: null,
  email: 'early@example.com',
  can_remove: true,
};

const me = member(5, 7, 'Me', '2026-01-01T00:00:00.000Z');

describe('the next owner', () => {
  it('is the remaining member who joined earliest', () => {
    const rows = [
      me,
      member(9, 2, 'Lena', '2026-03-01T00:00:00.000Z'),
      member(8, 3, 'Ivan', '2026-04-01T00:00:00.000Z'),
    ];

    expect(nextOwnerOf(rows, 7)).toBe('Lena');
  });

  it('goes to the lowest membership id on a tie, and to the email without a name', () => {
    const at = '2026-03-01T00:00:00.000Z';

    expect(nextOwnerOf([me, member(12, 2, 'Lena', at), member(11, 3, null, at)], 7)).toBe('user3@example.com');
  });

  it('never counts an invitation or the user leaving', () => {
    const rows = [
      invitation,
      member(2, 7, 'Me', '2025-01-01T00:00:00.000Z'),
      member(9, 2, 'Lena', '2026-03-01T00:00:00.000Z'),
    ];

    expect(nextOwnerOf(rows as SpaceMemberRow[], 7)).toBe('Lena');
  });

  it('is unknown when the roster has no join dates', () => {
    expect(nextOwnerOf([me, member(9, 2, 'Lena')], 7)).toBeNull();
  });
});

describe('the leave variant', () => {
  const others = [me, member(9, 2, 'Lena', '2026-03-01T00:00:00.000Z')];

  it.each([
    ['a member with others', { isOwner: false, memberRows: others, otherSpaceCount: 0 }, { kind: 'member' }],
    [
      'an owner with others',
      { isOwner: true, memberRows: others, otherSpaceCount: 0 },
      { kind: 'owner', successor: 'Lena' },
    ],
    [
      'the only member with another space',
      { isOwner: true, memberRows: [me], otherSpaceCount: 1 },
      { kind: 'deleteSpace' },
    ],
    [
      'the only member of the only space',
      { isOwner: true, memberRows: [me], otherSpaceCount: 0 },
      { kind: 'onlySpace' },
    ],
  ] as const)('fits %s', (_who, input, expected) => {
    expect(leaveVariantOf({ ...input, memberRows: [...input.memberRows], ownUserId: 7 })).toEqual(expected);
  });

  it('never blocks a member leaving others, even in the user’s only space', () => {
    expect(leaveVariantOf({ isOwner: false, memberRows: others, ownUserId: 7, otherSpaceCount: 0 }).kind).toBe(
      'member',
    );
  });
});
