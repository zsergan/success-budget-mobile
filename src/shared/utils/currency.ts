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
