import { ListGroup, ListRow } from '@components';

interface Props {
  onCreate: () => void;
  onJoin: () => void;
}

const SpacesSection = ({ onCreate, onJoin }: Props) => (
  <ListGroup label="Spaces">
    <ListRow
      icon="plus"
      label="Create new space"
      sub="Its own history, categories, limits and currency"
      onPress={onCreate}
    />
    <ListRow icon="mail" label="Join a space" sub="Use the 6-digit code from an invitation email" onPress={onJoin} />
  </ListGroup>
);

export default SpacesSection;
