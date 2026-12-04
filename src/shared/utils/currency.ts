import { getLocales } from 'expo-localization';

export interface CurrencyAffixes {
  prefix: string;
  suffix: string;
}

// Written after the amount in the issuing country's main left-to-right CLDR locale; the euro stays in front, as in English.
const SUFFIX_CURRENCIES = new Set(
  (
    'ALL AMD AOA AZN BAM BDT BIF BYN CDF CVE CZK DJF DKK GEL GNF HUF ISK KGS KHR KZT MDL MKD MMK MUR MZN NOK PLN RON ' +
    'RSD RUB SCR SEK STN TJS TMT UAH UZS VND XAF XOF XPF'
  ).split(' '),
);

const NBSP = '\u00a0';

const affixCache = new Map<string, CurrencyAffixes>();

// The currency's own symbol (the code if the device can't tell) and side: "$" before, " kr" after.
export const getCurrencyAffixes = (currency: string): CurrencyAffixes => {
  let affixes = affixCache.get(currency);
  if (affixes) return affixes;

  try {
    const sample = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      currencyDisplay: 'narrowSymbol',
    }).format(0);
    const [prefix, suffix = ''] = sample.split(/0[.,]?0*/);
    affixes = { prefix, suffix };
  } catch {
    affixes = { prefix: `${currency} `, suffix: '' };
  }

  // en-US puts every symbol in front, so it gives the symbol but not the side.
  if (SUFFIX_CURRENCIES.has(currency)) {
    affixes = { prefix: '', suffix: `${NBSP}${(affixes.prefix || affixes.suffix).trim()}` };
  }

  affixCache.set(currency, affixes);
  return affixes;
};

// The symbol alone, for a label beside an amount field or a badge: "$", "€", "kr".
export const currencySymbol = (currency: string) => {
  const { prefix, suffix } = getCurrencyAffixes(currency);

  return (prefix || suffix).trim();
};

// Puts the symbol around a formatted amount, after its sign: "-$75.00", "+€12.50", "100.00 kr".
export const withCurrencySymbol = (text: string, currency?: string) => {
  if (!currency) return text;

  const { prefix, suffix } = getCurrencyAffixes(currency);
  const sign = /^[-+−]/.test(text) ? text[0] : '';

  return `${sign}${prefix}${text.slice(sign.length)}${suffix}`;
};

// The currency of the phone's region ("RUB" in Russia), or null when the device does not say.
export const deviceCurrencyCode = (): string | null => {
  try {
    return getLocales().find((locale) => locale.currencyCode)?.currencyCode ?? null;
  } catch {
    return null;
  }
};

const FALLBACK_CURRENCY = 'USD';

// What a new space starts with: the region's currency when it is offered, else US dollars, else the first one.
export const pickDefaultCurrency = <T extends { code: string }>(currencies: T[], regionCode = deviceCurrencyCode()) =>
  currencies.find((currency) => currency.code === regionCode) ??
  currencies.find((currency) => currency.code === FALLBACK_CURRENCY) ??
  currencies[0];

export const MAX_SUGGESTED_CURRENCIES = 5;
const FALLBACK_SUGGESTIONS = ['USD', 'EUR', 'GBP'];

interface SuggestionContext {
  // One code per space of this account, repeats included: a currency used by more spaces ranks higher.
  spaceCodes: string[];
  regionCode: string | null;
  // The current or selected currency, shown in its own group.
  excludeCode?: string;
}

// Up to five: the account's own currencies by how many spaces use them (ties by code), the region's, then USD, EUR,
// GBP; only what the catalogue offers, each once. Fewer is fine; nothing else fills the gap.
export const suggestCurrencies = <T extends { code: string }>(
  catalogue: T[],
  { spaceCodes, regionCode, excludeCode }: SuggestionContext,
) => {
  const usage = new Map<string, number>();
  spaceCodes.forEach((code) => usage.set(code, (usage.get(code) ?? 0) + 1));
  const byUsage = [...usage.keys()].sort((a, b) => usage.get(b)! - usage.get(a)! || a.localeCompare(b));

  const byCode = new Map(catalogue.map((currency) => [currency.code, currency]));
  const picked: T[] = [];

  for (const code of [...byUsage, regionCode, ...FALLBACK_SUGGESTIONS]) {
    const currency = code ? byCode.get(code) : undefined;
    if (!currency || code === excludeCode || picked.includes(currency)) continue;
    picked.push(currency);
    if (picked.length === MAX_SUGGESTED_CURRENCIES) break;
  }

  return picked;
};

// The whole catalogue by code, A to Z, grouped under each code's first letter.
export const browseCurrencies = <T extends { code: string }>(catalogue: T[]) => {
  const groups = new Map<string, T[]>();

  [...catalogue]
    .sort((a, b) => a.code.localeCompare(b.code))
    .forEach((currency) => {
      const letter = currency.code[0]?.toUpperCase() ?? '#';
      groups.set(letter, [...(groups.get(letter) ?? []), currency]);
    });

  return [...groups].map(([letter, currencies]) => ({ letter, currencies }));
};

// How well a currency answers a search, lower first; null when it doesn't. Exact code or name come first, and every
// currency drawn with the typed symbol counts: "$" is several currencies, and none is assumed.
const matchRank = (currency: { code: string; name: string }, text: string) => {
  const code = currency.code.toLowerCase();
  const name = currency.name.toLowerCase();
  const symbol = currencySymbol(currency.code).toLowerCase();

  if (code === text) return 0;
  if (name === text) return 1;
  if (symbol === text) return 2;
  if (code.startsWith(text)) return 3;
  if (name.split(/[\s-]+/).some((word) => word.startsWith(text))) return 4;
  if (name.includes(text) || symbol.includes(text)) return 5;

  return null;
};

export const searchCurrencies = <T extends { code: string; name: string }>(catalogue: T[], query: string) => {
  const text = query.trim().toLowerCase();
  if (!text) return [];

  return catalogue
    .map((currency) => ({ currency, rank: matchRank(currency, text) }))
    .filter((match): match is { currency: T; rank: number } => match.rank !== null)
    .sort((a, b) => a.rank - b.rank || a.currency.code.localeCompare(b.currency.code))
    .map(({ currency }) => currency);
};
