import { ApiClientProvider } from '@awez/api';
import type { Locale } from '@awez/i18n';
import { I18nProvider } from '@awez/i18n/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { type RenderResult, render } from '@testing-library/react';
import type { ReactNode } from 'react';

import { browserApi } from '@/lib/browser-api';

/** Renders a component as the app does: its language, the query cache and the proxied API. */
export function renderApp(ui: ReactNode, locale: Locale = 'ar'): RenderResult {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });

  return render(
    <I18nProvider locale={locale}>
      <QueryClientProvider client={queryClient}>
        <ApiClientProvider client={browserApi(() => locale)}>{ui}</ApiClientProvider>
      </QueryClientProvider>
    </I18nProvider>,
  );
}
