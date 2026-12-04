import type { ComponentProps } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { resetSheets, swipeDownSheet, withSheetHost } from '@components/ConfirmationSheet/testing';
import LeaveSpaceDialog from './LeaveSpaceDialog';

jest.mock('react-native-worklets', () => jest.requireActual('react-native-worklets/src/mock'));
jest.mock('react-native-reanimated', () => jest.requireActual('react-native-reanimated/mock'));
jest.mock('@gorhom/bottom-sheet', () => jest.requireActual('@components/ConfirmationSheet/testing').bottomSheetMock);
jest.mock(
  '@components/Modals/BottomSheetModal/useReturnToRest',
  () => jest.requireActual('@components/ConfirmationSheet/testing').useReturnToRestMock,
);

const renderDialog = (props: Partial<ComponentProps<typeof LeaveSpaceDialog>> = {}) => {
  const handlers = {
    onConfirm: jest.fn(() => Promise.resolve()),
    onCancel: jest.fn(),
    onCreateSpace: jest.fn(),
    onJoinSpace: jest.fn(),
  };

  render(
    withSheetHost(
      <LeaveSpaceDialog
        isVisible
        spaceName="Flat"
        variant={{ kind: 'member' }}
        isPending={false}
        error={null}
        {...handlers}
        {...props}
      />,
    ),
  );

  return handlers;
};

beforeEach(() => resetSheets());

it.each([
  [
    'a member',
    { kind: 'member' },
    'Leave Flat?',
    'The space and its history stay with the other members. Your entries remain, labeled Former member.',
    'Leave space',
  ],
  [
    'an owner, naming the next one',
    { kind: 'owner', successor: 'Lena' },
    'Leave Flat?',
    'Lena will become the owner. The space and its history will stay with the other members. Your entries will remain, labeled Former member.',
    'Leave space',
  ],
  [
    'an owner when the roster can’t tell who is next',
    { kind: 'owner', successor: null },
    'Leave Flat?',
    'The member who joined earliest will become the owner. The space and its history will stay with the other members. Your entries will remain, labeled Former member.',
    'Leave space',
  ],
  [
    'the only member, with other spaces',
    { kind: 'deleteSpace' },
    'Delete this space?',
    'You’re the only member of “Flat”. Leaving deletes the space for good, with its history, categories and limits. Your other spaces aren’t affected. This can’t be undone.',
    'Delete space',
  ],
] as const)('tells %s what leaving does', async (_who, variant, title, description, action) => {
  const { onConfirm } = renderDialog({ variant });

  expect(screen.getByRole('header', { name: title })).toBeTruthy();
  expect(screen.getByText(description)).toBeTruthy();
  await act(async () => fireEvent.press(screen.getByRole('button', { name: action })));
  expect(onConfirm).toHaveBeenCalledTimes(1);
});

it('offers Create, Join and Cancel for the only space, and sends nothing', async () => {
  const { onConfirm, onCreateSpace, onJoinSpace, onCancel } = renderDialog({ variant: { kind: 'onlySpace' } });

  expect(screen.getByRole('header', { name: 'You can’t delete your only space' })).toBeTruthy();
  expect(screen.getByText('Create or join another space before deleting this one.')).toBeTruthy();
  expect(screen.queryByRole('button', { name: /Leave|Delete/ })).toBeNull();

  await act(async () => fireEvent.press(screen.getByRole('button', { name: 'Create a space' })));
  await act(async () => fireEvent.press(screen.getByRole('button', { name: 'Join a space' })));
  await act(async () => fireEvent.press(screen.getByRole('button', { name: 'Cancel' })));

  expect(onCreateSpace).toHaveBeenCalledTimes(1);
  expect(onJoinSpace).toHaveBeenCalledTimes(1);
  expect(onCancel).toHaveBeenCalledTimes(1);
  expect(onConfirm).not.toHaveBeenCalled();
});

it('says Deleting space… while the only member’s space is deleted', () => {
  renderDialog({ variant: { kind: 'deleteSpace' }, isPending: true });

  expect(screen.getByRole('button', { name: 'Deleting space…' })).toBeDisabled();
});

it('cannot be closed while leaving, and shows a failure over its actions', () => {
  const { onCancel } = renderDialog({ isPending: true, error: 'Couldn’t leave. Try again.' });

  expect(screen.getByRole('button', { name: 'Leaving…' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
  swipeDownSheet();

  expect(onCancel).not.toHaveBeenCalled();
  expect(screen.getByText('Couldn’t leave. Try again.')).toBeTruthy();
});
