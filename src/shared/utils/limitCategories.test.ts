import type { LimitCategoryModel, LimitModel } from '@api/models';
import { AppColor } from '@shared/enums';

import {
  categoryCountText,
  categoryPreview,
  filterLimitCategories,
  limitDisplayName,
  sortLimitCategories,
} from './limitCategories';

const category = (id: number, name: string): LimitCategoryModel => ({ id, name, icon: 'other', color: AppColor.SLATE });
const names = (categories: LimitCategoryModel[]) => categories.map((item) => item.name);
const many = (count: number) => Array.from({ length: count }, (_, index) => category(index + 1, `Cat ${100 + index}`));

describe('sortLimitCategories', () => {
  it('orders by case-insensitive name, then by id, without touching the saved order', () => {
    const saved = [category(3, 'cafe'), category(1, 'Books'), category(2, 'Cafe'), category(4, 'apparel')];

    expect(sortLimitCategories(saved).map(({ id }) => id)).toEqual([4, 1, 2, 3]);
    expect(saved.map(({ id }) => id)).toEqual([3, 1, 2, 4]);
  });
});

describe('categoryCountText', () => {
  it('writes the count out with singular and plural', () => {
    expect(categoryCountText(1)).toBe('1 category');
    expect(categoryCountText(2)).toBe('2 categories');
    expect(categoryCountText(30)).toBe('30 categories');
  });
});

describe('categoryPreview', () => {
  it.each([
    [1, 'Cat 100'],
    [2, 'Cat 100, Cat 101'],
    [16, 'Cat 100, Cat 101 +14 more'],
    [17, 'Cat 100, Cat 101 +15 more'],
    [30, 'Cat 100, Cat 101 +28 more'],
  ])('names at most two of %i categories and counts the rest', (count, preview) => {
    expect(categoryPreview(many(count).reverse())).toBe(preview);
  });
});

describe('limitDisplayName', () => {
  const limit = (name: string | null, categories: LimitCategoryModel[]): LimitModel => ({
    id: 1,
    name,
    amount: '10.00',
    spent: 0,
    inPercent: 0,
    categories,
  });

  it('prefers the saved name, then the only category', () => {
    expect(limitDisplayName(limit('Fun', [category(1, 'Cafe'), category(2, 'Gifts')]))).toBe('Fun');
    expect(limitDisplayName(limit(null, [category(1, 'Grocery')]))).toBe('Grocery');
  });
});

describe('filterLimitCategories', () => {
  const list = [category(1, 'Baby supplies'), category(2, 'School supplies'), category(3, 'Vet')];

  it('matches trimmed, case-insensitive parts of names', () => {
    expect(names(filterLimitCategories(list, '  SUP '))).toEqual(['Baby supplies', 'School supplies']);
    expect(names(filterLimitCategories(list, 'ool s'))).toEqual(['School supplies']);
  });

  it('keeps every category for an empty or blank query and none for no match', () => {
    expect(filterLimitCategories(list, '   ')).toBe(list);
    expect(filterLimitCategories(list, 'gym')).toEqual([]);
  });
});
