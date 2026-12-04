import {
  browseCurrencies,
  currencySymbol,
  pickDefaultCurrency,
  searchCurrencies,
  suggestCurrencies,
  withCurrencySymbol,
} from './currency';

describe('currency symbols', () => {
  it('reads the narrow symbol of a currency', () => {
    expect(currencySymbol('USD')).toBe('$');
    expect(currencySymbol('EUR')).toBe('€');
    expect(currencySymbol('GBP')).toBe('£');
  });

  it('falls back to the code for one the device cannot format', () => {
    expect(currencySymbol('??')).toBe('??');
    expect(withCurrencySymbol('12.00', '??')).toBe('?? 12.00');
  });

  it('puts the symbol after the sign of an amount', () => {
    expect(withCurrencySymbol('-75.00', 'USD')).toBe('-$75.00');
    expect(withCurrencySymbol('+2 400.00', 'EUR')).toBe('+€2 400.00');
    expect(withCurrencySymbol('0.00', 'USD')).toBe('$0.00');
    expect(withCurrencySymbol('12.00')).toBe('12.00');
  });

  it.each([
    ['SEK', 'kr'],
    ['NOK', 'kr'],
    ['DKK', 'kr'],
    ['RUB', '₽'],
    ['PLN', 'zł'],
  ])('puts the symbol of %s after the amount', (code, symbol) => {
    expect(withCurrencySymbol('100.00', code)).toBe(`100.00\u00a0${symbol}`);
    expect(withCurrencySymbol('-75.00', code)).toBe(`-75.00\u00a0${symbol}`);
    expect(currencySymbol(code)).toBe(symbol);
  });

  it('keeps a suffix currency after the amount when the device cannot format it', () => {
    const format = jest.spyOn(Intl, 'NumberFormat').mockImplementation(() => {
      throw new RangeError('unsupported');
    });

    expect(withCurrencySymbol('12.00', 'CZK')).toBe('12.00\u00a0CZK');
    format.mockRestore();
  });
});

const CURRENCIES = [
  { id: 1, code: 'USD', name: 'US Dollar' },
  { id: 2, code: 'EUR', name: 'Euro' },
  { id: 3, code: 'RUB', name: 'Russian Ruble' },
  { id: 4, code: 'AMD', name: 'Armenian Dram' },
];

describe('the default currency', () => {
  it('is the phone region’s when it is offered', () => {
    expect(pickDefaultCurrency(CURRENCIES, 'RUB')?.code).toBe('RUB');
  });

  it('falls back to US dollars, then to the first currency', () => {
    expect(pickDefaultCurrency(CURRENCIES, 'XYZ')?.code).toBe('USD');
    expect(pickDefaultCurrency(CURRENCIES, null)?.code).toBe('USD');
    expect(pickDefaultCurrency(CURRENCIES.slice(1), null)?.code).toBe('EUR');
  });
});

const CATALOGUE = [
  ...CURRENCIES,
  { id: 5, code: 'GBP', name: 'Pound Sterling' },
  { id: 6, code: 'CAD', name: 'Canadian Dollar' },
  { id: 7, code: 'AUD', name: 'Australian Dollar' },
  { id: 8, code: 'CHF', name: 'Swiss Franc' },
  { id: 9, code: 'XOF', name: 'West African CFA Franc' },
  { id: 10, code: 'MXN', name: 'Mexican Peso' },
  { id: 11, code: 'JPY', name: 'Japanese Yen' },
];
const codes = (list: { code: string }[]) => list.map(({ code }) => code);

describe('suggested currencies', () => {
  const suggest = (spaceCodes: string[], regionCode: string | null, excludeCode?: string) =>
    codes(suggestCurrencies(CATALOGUE, { spaceCodes, regionCode, excludeCode }));

  it('ranks the account’s currencies by how many spaces use them, ties by code', () => {
    expect(suggest(['EUR', 'USD', 'USD', 'CHF', 'AMD'], null)).toEqual(['USD', 'AMD', 'CHF', 'EUR', 'GBP']);
  });

  it('adds the region’s currency, then USD, EUR and GBP, each once', () => {
    expect(suggest(['USD', 'USD', 'EUR'], 'CAD')).toEqual(['USD', 'EUR', 'CAD', 'GBP']);
    expect(suggest([], 'USD')).toEqual(['USD', 'EUR', 'GBP']);
  });

  it('leaves out the current or selected currency without filling the gap', () => {
    expect(suggest(['USD', 'EUR'], 'USD', 'USD')).toEqual(['EUR', 'GBP']);
  });

  it('keeps only what the catalogue offers', () => {
    expect(suggest(['ZZZ'], 'XYZ')).toEqual(['USD', 'EUR', 'GBP']);
    expect(codes(suggestCurrencies([], { spaceCodes: ['USD'], regionCode: 'EUR' }))).toEqual([]);
  });

  it('stops at five', () => {
    expect(suggest(['AMD', 'AUD', 'CAD', 'CHF', 'JPY', 'MXN'], 'RUB')).toHaveLength(5);
  });
});

describe('searching the catalogue', () => {
  const search = (query: string) => codes(searchCurrencies(CATALOGUE, query));

  it('puts an exact code or name first, then partial matches', () => {
    expect(search('eur')).toEqual(['EUR']);
    expect(search('euro')).toEqual(['EUR']);
    expect(search('franc')).toEqual(['CHF', 'XOF']);
    expect(search('CA')[0]).toBe('CAD');
  });

  it('finds every currency drawn with a symbol, without picking one', () => {
    expect(search('$')).toEqual(expect.arrayContaining(['USD', 'CAD', 'AUD', 'MXN']));
    expect(search('€')).toEqual(['EUR']);
  });

  it('ignores case and an empty query', () => {
    expect(search('  SWISS ')).toEqual(['CHF']);
    expect(search('   ')).toEqual([]);
  });
});

it('browses the whole catalogue by code, A to Z, grouped by its first letter', () => {
  const groups = browseCurrencies(CATALOGUE);

  expect(groups.map(({ letter }) => letter)).toEqual(['A', 'C', 'E', 'G', 'J', 'M', 'R', 'U', 'X']);
  expect(codes(groups[0].currencies)).toEqual(['AMD', 'AUD']);
});
