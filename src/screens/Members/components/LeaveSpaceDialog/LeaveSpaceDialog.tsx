import type { Confirmation } from '@components';
import { ConfirmationSheet } from '@components';
import type { LeaveVariant } from './leaveVariant';

interface Props {
  isVisible: boolean;
  spaceName: string;
  variant: LeaveVariant;
  isPending: boolean;
  error: string | null;
  onConfirm: () => Promise<void>;
  onCancel: () => void;
  onCreateSpace: () => void;
  onJoinSpace: () => void;
}

const STAYS =
  'The space and its history will stay with the other members. Your entries will remain, labeled Former member.';

const confirmationOf = ({
  spaceName,
  variant,
  isPending,
  error,
  onConfirm,
  onCancel,
  onCreateSpace,
  onJoinSpace,
}: Omit<Props, 'isVisible'>): Confirmation => {
  const message = error ? { text: error } : undefined;
  const leave = { label: 'Leave space', tone: 'danger' as const, busyLabel: 'Leaving…', onPress: onConfirm };

  switch (variant.kind) {
    case 'member':
      return {
        title: `Leave ${spaceName}?`,
        description:
          'The space and its history stay with the other members. Your entries remain, labeled Former member.',
        primaryAction: leave,
        onCancel,
        isPending,
        message,
      };
    case 'owner':
      return {
        title: `Leave ${spaceName}?`,
        description: variant.successor
          ? `${variant.successor} will become the owner. ${STAYS}`
          : `The member who joined earliest will become the owner. ${STAYS}`,
        primaryAction: leave,
        onCancel,
        isPending,
        message,
      };
    case 'deleteSpace':
      return {
        title: 'Delete this space?',
        description: `You’re the only member of “${spaceName}”. Leaving deletes the space for good, with its history, categories and limits. Your other spaces aren’t affected. This can’t be undone.`,
        primaryAction: { label: 'Delete space', tone: 'danger', busyLabel: 'Deleting space…', onPress: onConfirm },
        onCancel,
        isPending,
        message,
      };
    case 'onlySpace':
      return {
        title: 'You can’t delete your only space',
        description: 'Create or join another space before deleting this one.',
        primaryAction: { label: 'Create a space', onPress: onCreateSpace },
        additionalAction: { label: 'Join a space', onPress: onJoinSpace },
        onCancel,
      };
  }
};

// Says what leaving does here: a member leaves, an owner hands the space to the next member, and the only member
// deletes it, which the server allows only while another space remains.
const LeaveSpaceDialog = ({ isVisible, ...props }: Props) => (
  <ConfirmationSheet confirmation={isVisible ? confirmationOf(props) : null} />
);

export default LeaveSpaceDialog;
