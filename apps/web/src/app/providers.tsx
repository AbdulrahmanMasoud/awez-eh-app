'use client';

import type { Dictionary, Locale } from '@awez/i18n';
import { I18nProvider } from '@awez/i18n/react';
import type { ReactNode } from 'react';

import type { PushConfig } from '@/config';
import { PushConfigProvider } from '@/lib/push/use-push';

/**
 * What every page needs on the client: its language and that language's texts, handed over by
 * the server so they are not JavaScript, and the push settings of where the site runs. Kept small: it is in every first load.
 */
export function Providers({
  locale,
  dictionary,
  push,
  children,
}: {
  locale: Locale;
  dictionary: Dictionary;
  push: PushConfig;
  children: ReactNode;
}): ReactNode {
  return (
    <I18nProvider locale={locale} dictionary={dictionary}>
      <PushConfigProvider config={push}>{children}</PushConfigProvider>
    </I18nProvider>
  );
}
