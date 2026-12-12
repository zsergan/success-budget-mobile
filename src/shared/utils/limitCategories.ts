import type { LimitCategoryModel, LimitModel } from '@api/models';

// Above this many categories a limit's inspection offers search, as the transaction form's category list does.
export const LIMIT_SEARCH_THRESHOLD = 16;

const PREVIEW_NAMES = 2;

// Display order only (case-insensitive name, then id): what is saved keeps its own order.
export const sortLimitCategories = (categories: LimitCategoryModel[]): LimitCategoryModel[] =>
  [...categories].sort((a, b) => {
    const byName = a.name.toLowerCase().localeCompare(b.name.toLowerCase());
    return byName !== 0 ? byName : a.id - b.id;
  });

export const categoryCountText = (count: number) => `${count} ${count === 1 ? 'category' : 'categories'}`;

// At most two names in display order, the rest counted, so the names plus "+N more" always add up to the count.
export const categoryPreview = (categories: LimitCategoryModel[]) => {
  const names = sortLimitCategories(categories).map((category) => category.name);
  const rest = names.length - PREVIEW_NAMES;

  return names.slice(0, PREVIEW_NAMES).join(', ') + (rest > 0 ? ` +${rest} more` : '');
};

export const limitDisplayName = ({ name, categories }: LimitModel) => name ?? categories[0]?.name ?? 'Limit';

export const filterLimitCategories = (categories: LimitCategoryModel[], query: string) => {
  const needle = query.trim().toLowerCase();

  return needle ? categories.filter(({ name }) => name.toLowerCase().includes(needle)) : categories;
};
