import { describeChange, formatChange, formatComparedPeriod, formatComparisonLabel } from './comparison';

describe('formatChange', () => {
  it('colors a rise by what it means for the figure', () => {
    expect(formatChange({ delta: '434.00', percent: 12.0 }, 'income')).toEqual({
      text: '+12%',
      tone: 'good',
      hasPercent: true,
    });
    expect(formatChange({ delta: '110.40', percent: 4.0 }, 'expense')).toEqual({
      text: '+4%',
      tone: 'bad',
      hasPercent: true,
    });
    expect(formatChange({ delta: '-13.70', percent: -26.2 }, 'expense').text).toBe('−26%');
  });

  it('keeps an unchanged figure neutral', () => {
    expect(formatChange({ delta: '0.00', percent: 0.3 }, 'income')).toEqual({
      text: '0%',
      tone: 'neutral',
      hasPercent: true,
    });
  });

  it('shows No comparison for a zero base', () => {
    expect(formatChange({ delta: '1700.00', percent: null }, 'income')).toEqual({
      text: 'No comparison',
      tone: 'neutral',
      hasPercent: false,
    });
  });
});

describe('describeChange', () => {
  it('points one arrow the way the money moved and colours it by what that means', () => {
    expect(describeChange({ delta: '434.00', percent: 12.0 }, 'income')).toEqual({
      direction: 'up',
      amount: '434.00',
      percent: '12%',
      tone: 'good',
    });
    expect(describeChange({ delta: '110.40', percent: 4.0 }, 'expense')).toEqual({
      direction: 'up',
      amount: '110.40',
      percent: '4%',
      tone: 'bad',
    });
    expect(describeChange({ delta: '-24.80', percent: -4.4 }, 'expense')).toEqual({
      direction: 'down',
      amount: '24.80',
      percent: '4%',
      tone: 'good',
    });
    expect(describeChange({ delta: '-13.70', percent: -26.2 }, 'income')).toMatchObject({
      direction: 'down',
      tone: 'bad',
    });
  });

  it('says no change for equal amounts, whatever share came with them', () => {
    expect(describeChange({ delta: '0.00', percent: 0 }, 'income')).toEqual({
      direction: null,
      amount: '0.00',
      percent: null,
      tone: 'neutral',
    });
    expect(describeChange({ delta: '-0.00', percent: null }, 'expense').direction).toBeNull();
  });

  it('keeps a small change and its arrow, under 1%', () => {
    expect(describeChange({ delta: '0.40', percent: 0.3 }, 'income')).toMatchObject({
      direction: 'up',
      percent: '<1%',
    });
    expect(describeChange({ delta: '-0.40', percent: -0.6 }, 'expense')).toMatchObject({
      direction: 'down',
      percent: '<1%',
    });
  });

  it('shows the money without a share for a zero base', () => {
    expect(describeChange({ delta: '1700.00', percent: null }, 'income')).toEqual({
      direction: 'up',
      amount: '1700.00',
      percent: null,
      tone: 'good',
    });
  });

  it('keeps every cent of a large change', () => {
    expect(describeChange({ delta: '-98765432109876543.21', percent: -50 }, 'expense').amount).toBe(
      '98765432109876543.21',
    );
  });
});

describe('formatComparedPeriod', () => {
  it('names the compared period without a preposition', () => {
    expect(
      formatComparedPeriod(
        { type: 'month', start_date: '2026-01-01' },
        { start_date: '2025-12-01', end_date: '2025-12-31', actual_end_date: '2025-12-28' },
      ),
    ).toBe('1–28 Dec 2025');
  });
});

describe('formatComparisonLabel', () => {
  it('names the days of a like-for-like cut', () => {
    expect(
      formatComparisonLabel(
        { type: 'month', start_date: '2026-09-01' },
        {
          start_date: '2026-08-01',
          end_date: '2026-08-31',
          actual_end_date: '2026-08-28',
        },
      ),
    ).toBe('vs 1–28 Aug');
  });

  it('names a whole previous month or year', () => {
    expect(
      formatComparisonLabel(
        { type: 'month', start_date: '2026-08-01' },
        { start_date: '2026-07-01', end_date: '2026-07-31', actual_end_date: '2026-07-31' },
      ),
    ).toBe('vs July');
    expect(
      formatComparisonLabel(
        { type: 'month', start_date: '2026-01-01' },
        { start_date: '2025-12-01', end_date: '2025-12-31', actual_end_date: '2025-12-31' },
      ),
    ).toBe('vs December 2025');
    expect(
      formatComparisonLabel(
        { type: 'year', start_date: '2025-01-01' },
        { start_date: '2024-01-01', end_date: '2024-12-31', actual_end_date: '2024-12-31' },
      ),
    ).toBe('vs 2024');
  });

  it('names a whole week by its days and a cut year with its year', () => {
    expect(
      formatComparisonLabel(
        { type: 'week', start_date: '2026-09-07' },
        { start_date: '2026-08-31', end_date: '2026-09-06', actual_end_date: '2026-09-06' },
      ),
    ).toBe('vs 31 Aug – 6 Sep');
    expect(
      formatComparisonLabel(
        { type: 'year', start_date: '2026-01-01' },
        {
          start_date: '2025-01-01',
          end_date: '2025-12-31',
          actual_end_date: '2025-09-28',
        },
      ),
    ).toBe('vs 1 Jan – 28 Sep 2025');
  });
});
