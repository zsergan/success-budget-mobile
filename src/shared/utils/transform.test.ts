import { TransactionType } from '@shared/enums';
import { formatAmount, formatMoneyAmount, formatSignedAmount, keepTogether } from './transform';

describe('formatMoneyAmount', () => {
  it('always shows two decimal places', () => {
    expect(formatMoneyAmount('12', 'USD')).toBe('$12.00');
    expect(formatMoneyAmount('1234.5', 'USD')).toBe('$1 234.50');
    expect(formatMoneyAmount(0.1)).toBe('0.10');
  });

  it('keeps every cent of a total past the precision of a number', () => {
    expect(formatMoneyAmount('98765432109876543.21', 'USD')).toBe('$98 765 432 109 876 543.21');
    expect(formatMoneyAmount('-90071992547409.99')).toBe('-90 071 992 547 409.99');
  });

  it('shows a negative zero as zero', () => {
    expect(formatMoneyAmount('-0.00')).toBe('0.00');
  });
});

describe('formatAmount', () => {
  it('leaves income unsigned and gives expense a real minus', () => {
    expect(formatAmount('850', TransactionType.INCOME, 'USD')).toBe('$850.00');
    expect(formatAmount('84.2', TransactionType.EXPENSE, 'USD')).toBe('−$84.20');
    expect(formatAmount('12345678901234567.89', TransactionType.EXPENSE, 'USD')).toBe('−$12 345 678 901 234 567.89');
  });
});

describe('keepTogether', () => {
  it('joins digit groups and a suffix symbol with non-breaking spaces', () => {
    expect(keepTogether(formatMoneyAmount('1234567.5', 'SEK'))).toBe('1\u00a0234\u00a0567.50\u00a0kr');
    expect(keepTogether('-$1 900.00')).not.toMatch(/ /);
  });
});

describe('formatSignedAmount', () => {
  it('leaves a positive total unsigned', () => {
    expect(formatSignedAmount(1200, 'USD')).toBe('$1 200.00');
  });

  it('gives a negative total a real minus', () => {
    expect(formatSignedAmount(-56.5, 'USD')).toBe('−$56.50');
  });

  it('shows zero without a sign', () => {
    expect(formatSignedAmount(0, 'USD')).toBe('$0.00');
  });

  it('signs a server total from its text without losing cents', () => {
    expect(formatSignedAmount('12345678901234567.89', 'USD')).toBe('$12 345 678 901 234 567.89');
    expect(formatSignedAmount('-31.50', 'USD')).toBe('−$31.50');
    expect(formatSignedAmount('-0.00', 'USD')).toBe('$0.00');
    expect(formatSignedAmount('0.00', 'USD')).toBe('$0.00');
  });

  it('omits the currency when there is none', () => {
    expect(formatSignedAmount(-56)).toBe('−56.00');
  });
});
