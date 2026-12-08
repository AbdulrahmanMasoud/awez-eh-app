'use client';

import type { Locale } from '@awez/i18n';
import { I18nProvider } from '@awez/i18n/react';
import type { ReactNode } from 'react';

/** What every page needs on the client: its language. Kept small: it is in every first load. */
export function Providers({ locale, children }: { locale: Locale; children: ReactNode }): ReactNode {
  return <I18nProvider locale={locale}>{children}</I18nProvider>;
}
