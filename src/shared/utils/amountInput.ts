// One mark sets the thousands apart all through: "1 234", "1,234" or "1.234.567".
const GROUPED = /^[1-9]\d{0,2}(?:([ '.,])\d{3})(?:\1\d{3})*$/;
const DIGITS = /^\d*$/;

const joinGroups = (text: string) => text.replace(/[ '.,]/g, '');

// The whole and the fraction of an amount as typed or pasted, with either decimal separator. A single "." or "," is
// always the decimal one, so "1,234" reads as three decimal places, not as a thousand. Null for anything else.
export const splitAmount = (text: string): { whole: string; fraction: string } | null => {
  const compact = text.trim().replace(/\s/g, ' ').replace(/’/g, "'");
  const marks = compact.match(/[ '.,]/g);

  if (!marks) return compact && DIGITS.test(compact) ? { whole: compact, fraction: '' } : null;

  const last = marks[marks.length - 1];
  const isDecimal = (last === '.' || last === ',') && (marks.length === 1 || marks[0] !== last);

  if (!isDecimal) return GROUPED.test(compact) ? { whole: joinGroups(compact), fraction: '' } : null;

  const whole = compact.slice(0, compact.lastIndexOf(last));
  const fraction = compact.slice(compact.lastIndexOf(last) + 1);
  const isAmount = (DIGITS.test(whole) || GROUPED.test(whole)) && DIGITS.test(fraction) && !!(whole + fraction);

  return isAmount ? { whole: joinGroups(whole), fraction } : null;
};

const CURRENCY_SIGN = /^[$£¤¥₠-⃏]\s*|\s*[$£¤¥₠-⃏]$/g;

const readWhole = (text: string) => {
  const trimmed = text.trim();
  if (trimmed === '') return '';

  const amount = trimmed.replace(CURRENCY_SIGN, '');
  if (amount === '.' || amount === ',') return '0.';

  const parts = splitAmount(amount);
  if (!parts || parts.fraction.length > 2) return null;

  const whole = parts.whole.replace(/^0+(?=\d)/, '') || '0';

  return parts.fraction || /[.,]$/.test(amount) ? `${whole}.${parts.fraction}` : whole;
};

const TYPED = /^\d*[.,]?\d*$/;

// An edit leaves the spaces of the text it was made in out of place: without them, "1 2345" is one digit more than
// "1 234". Null when what was put in has groups of its own: a formatted amount never joins the digits around it.
const dropShownSpaces = (text: string, before: string) => {
  const shared = Math.min(text.length, before.length);
  let start = 0;
  while (start < shared && text[start] === before[start]) start += 1;
  let end = 0;
  while (end < shared - start && text[text.length - 1 - end] === before[before.length - 1 - end]) end += 1;

  const plain = text.replace(/ /g, '');
  const isPlainEdit = !/\s/.test(text.slice(start, text.length - end)) && TYPED.test(plain);

  return isPlainEdit ? plain : null;
};

// The plain amount ("1234.5", "0." while typing) in what the field now holds, or null for what is none; never cut or
// rounded into another amount. `before` is what the field may have held just before the edit.
export const readAmountInput = (text: string, before: string[] = []): string | null =>
  [text, ...before.map((shown) => dropShownSpaces(text, shown))].reduce<string | null>(
    (found, candidate) => found ?? (candidate === null ? null : readWhole(candidate)),
    null,
  );

// The same amount with its thousands set apart by spaces, as the app shows money: "1234567.5" reads "1 234 567.5".
export const groupAmountInput = (value: string) => {
  const [whole, ...rest] = value.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

  return rest.length ? `${grouped}.${rest.join('')}` : grouped;
};
