import { ListGroup, ListRow } from '@components';
import { getLoadState } from '@redux/api/loadState';
import { useAppSelector, useSpaceArg } from '@redux/hooks';
import { useGetCategoriesQuery } from '@redux/state/category/api';
import { useGetSpacesQuery } from '@redux/state/space/api';
import { selectCurrentSpace } from '@redux/state/space/selectors';
import { SpaceType } from '@shared/enums';
import SpaceCurrencyRow from '../SpaceCurrencyRow/SpaceCurrencyRow';
import { categoriesLabel, memberCountLabel } from './memberCountLabel';

interface Props {
  onOpenMembers: () => void;
  onOpenCategories: () => void;
}

// What belongs to the space in use: who is in it, its categories and its currency.
const CurrentSpaceSection = ({ onOpenMembers, onOpenCategories }: Props) => {
  const space = useAppSelector(selectCurrentSpace);
  const spacesQuery = useGetSpacesQuery();
  const categoriesQuery = useGetCategoriesQuery(useSpaceArg());
  const categories = categoriesQuery.currentData;

  if (!space) {
    const { isLoading } = getLoadState(spacesQuery);
    // With no space at all, Spaces below offers Create and Join.
    if (!isLoading && spacesQuery.currentData?.length === 0) return null;

    return (
      <ListGroup label="Current space">
        <ListRow
          icon="users"
          iconTone="accent"
          label={isLoading ? 'Loading…' : 'Couldn’t load your space'}
          sub={isLoading ? null : 'Pull down to try again'}
        />
      </ListGroup>
    );
  }

  const members = memberCountLabel(space);
  const counts = categories && {
    active: categories.incomes.length + categories.expenses.length,
    archived: categories.archived.length,
  };

  return (
    <ListGroup label="Current space">
      <ListRow
        icon={space.type === SpaceType.PERSONAL ? 'user' : 'users'}
        iconTone="accent"
        label={space.name}
        sub={`Members · ${members}`}
        onPress={onOpenMembers}
        accessibilityLabel={`${space.name}, members: ${members}. Open members`}
      />
      <ListRow
        icon="grid"
        label="Categories"
        sub={categoriesLabel(counts, getLoadState(categoriesQuery).isLoading)}
        onPress={onOpenCategories}
      />
      <SpaceCurrencyRow space={space} />
    </ListGroup>
  );
};

export default CurrentSpaceSection;
