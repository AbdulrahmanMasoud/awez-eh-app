'use client';

import type { Dictionary, Locale } from '@awez/i18n';
import { I18nProvider } from '@awez/i18n/react';
import type { ReactNode } from 'react';

/**
 * What every page needs on the client: its language and that language's texts, handed over by
 * the server so they are not JavaScript. Kept small: it is in every first load.
 */
export function Providers({
  locale,
  dictionary,
  children,
}: {
  locale: Locale;
  dictionary: Dictionary;
  children: ReactNode;
}): ReactNode {
  return (
    <I18nProvider locale={locale} dictionary={dictionary}>
      {children}
    </I18nProvider>
  );
}
