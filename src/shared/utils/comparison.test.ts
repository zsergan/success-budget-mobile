import { formatChange, formatComparisonLabel } from './comparison';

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
