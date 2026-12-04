import { ListGroup, ListRow } from '@components';
import { getLoadState } from '@redux/api/loadState';
import { useGetProfileQuery } from '@redux/state/profile/api';

interface Props {
  onManage: () => void;
}

// The account itself: who is signed in, and the way to its settings.
const IdentityCard = ({ onManage }: Props) => {
  const profileQuery = useGetProfileQuery();
  const profile = profileQuery.currentData;
  const { hasError } = getLoadState(profileQuery);
  const name = profile?.name?.trim() || null;
  const label = name ?? profile?.email ?? (hasError ? 'Your account' : 'Loading…');

  return (
    <ListGroup>
      <ListRow
        initial={name ?? profile?.email ?? ' '}
        isProminent
        label={label}
        sub={name ? profile?.email : null}
        isSubAddress
        value="Manage"
        onPress={onManage}
        accessibilityLabel={
          profile ? `Manage account: ${[name, profile.email].filter(Boolean).join(', ')}` : 'Manage account'
        }
      />
    </ListGroup>
  );
};

export default IdentityCard;
