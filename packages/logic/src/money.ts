import { type AppLocale, intlLocale } from './digits';

/** Money as the API sends it: a decimal string in the currency's units, never a float. */
export interface Money {
  readonly amount: string;
  readonly currency: string;
}

const DECIMAL = /^(-?)(\d+)(?:\.(\d+))?$/;

/** The fraction digits money carries (piasters). */
const MINOR_DIGITS = 2;

/**
 * The amount in minor units (piasters) as an integer, read from the text itself: no float ever
 * holds it. `null` for anything that is not a plain decimal.
 */
export function toMinorUnits(amount: string): bigint | null {
  const match = DECIMAL.exec(amount.trim());

  if (match === null) {
    return null;
  }

  const [, sign = '', units = '0', fraction = ''] = match;

  if (fraction.length > MINOR_DIGITS && /[1-9]/.test(fraction.slice(MINOR_DIGITS))) {
    return null;
  }

  const minor = BigInt(units) * 100n + BigInt(fraction.slice(0, MINOR_DIGITS).padEnd(MINOR_DIGITS, '0'));

  return sign === '-' ? -minor : minor;
}

const SYMBOLS: Readonly<Record<string, Readonly<Record<AppLocale, string>>>> = {
  EGP: { ar: 'ج.م', en: 'EGP' },
};

/**
 * "6,500 ج.م": grouped units, the piasters only when there are any, and the currency as the
 * language writes it. An amount that cannot be read is shown as the API sent it.
 */
export function formatMoney(money: Money, locale: AppLocale): string {
  const minor = toMinorUnits(money.amount);
  const symbol = SYMBOLS[money.currency]?.[locale] ?? money.currency;

  if (minor === null) {
    return `${money.amount} ${symbol}`;
  }

  const negative = minor < 0n;
  const absolute = negative ? -minor : minor;
  const units = new Intl.NumberFormat(intlLocale(locale)).format(absolute / 100n);
  const piasters = absolute % 100n;
  const fraction = piasters === 0n ? '' : `.${piasters.toString().padStart(MINOR_DIGITS, '0')}`;

  return `${negative ? '-' : ''}${units}${fraction} ${symbol}`;
}
