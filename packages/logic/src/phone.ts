import { toWesternDigits } from './digits';

const mobile = /^01[0125]\d{8}$/;

/**
 * An Egyptian mobile number as residents write it, `01XXXXXXXXX`, or null when it is not one.
 * Accepts `+20`, `0020` and `20` in front, spaces and dashes, and Arabic-Indic digits: the same
 * forms the API accepts. The API still decides; this only saves a round trip for a typo.
 */
export function normalizeEgyptianMobile(input: string): string | null {
  let digits = toWesternDigits(input).replace(/[\s\-().]/g, '');

  if (digits.startsWith('+20')) {
    digits = `0${digits.slice(3)}`;
  } else if (digits.startsWith('0020')) {
    digits = `0${digits.slice(4)}`;
  } else if (digits.startsWith('20') && digits.length === 12) {
    digits = `0${digits.slice(2)}`;
  }

  return mobile.test(digits) ? digits : null;
}

/** A number of the API (`+201012345678`) for reading: `010 1234 5678`. Always shown left-to-right. */
export function formatPhone(phone: string): string {
  const local = normalizeEgyptianMobile(phone);

  return local === null ? phone : `${local.slice(0, 3)} ${local.slice(3, 7)} ${local.slice(7)}`;
}
