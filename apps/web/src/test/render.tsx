import { type Locale, dictionaries } from '@awez/i18n';
import { I18nProvider } from '@awez/i18n/react';
import { type RenderResult, render } from '@testing-library/react';
import type { ReactNode } from 'react';

import { ApiProvider } from '@/components/api-provider';

/** Renders a component as a page does: in its language. */
export function renderApp(ui: ReactNode, locale: Locale = 'ar'): RenderResult {
  return render(
    <I18nProvider locale={locale} dictionary={dictionaries[locale]}>
      {ui}
    </I18nProvider>,
  );
}

/** Renders an interactive screen: its language, the query cache and the proxied API. */
export function renderScreen(ui: ReactNode, locale: Locale = 'ar'): RenderResult {
  return renderApp(<ApiProvider>{ui}</ApiProvider>, locale);
}
