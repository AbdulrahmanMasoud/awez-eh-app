/**
 * The one digit setting (DECISIONS 7): Western digits (0–9) in both languages, as in the admin
 * panel. Changing it here changes every number the apps show.
 */
export const numberingSystem = 'latn';

export type AppLocale = 'ar' | 'en';

/** The Intl locale for a language, with the digit setting applied. */
export function intlLocale(locale: AppLocale): string {
  return `${locale === 'ar' ? 'ar-EG' : 'en-GB'}-u-nu-${numberingSystem}`;
}

export function formatNumber(value: number | bigint, locale: AppLocale): string {
  return new Intl.NumberFormat(intlLocale(locale)).format(value);
}
