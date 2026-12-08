import { type Locale, defaultLocale, isLocale } from '@awez/i18n';
import { cookies } from 'next/headers';

import { appConfig } from '@/config';

/** Arabic unless the resident chose English (CLAUDE.md rule 5): the browser's language is not asked. */
export async function currentLocale(): Promise<Locale> {
  const chosen = (await cookies()).get(appConfig.localeCookie)?.value;

  return isLocale(chosen) ? chosen : defaultLocale;
}
