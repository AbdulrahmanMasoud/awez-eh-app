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

/** Arabic-Indic (٠–٩) and Persian (۰–۹) digits as 0–9: what a resident types becomes what the API reads. */
export function toWesternDigits(text: string): string {
  return text.replace(/[٠-٩۰-۹]/g, (digit) => {
    const code = digit.charCodeAt(0);

    return String(code >= 0x06f0 ? code - 0x06f0 : code - 0x0660);
  });
}

/** A badge's count: "3", or "9+" past nine; nothing at zero. */
export function formatBadge(count: number, locale: AppLocale): string | null {
  const most = 9;

  if (count <= 0) {
    return null;
  }

  return count > most ? `${formatNumber(most, locale)}+` : formatNumber(count, locale);
}
