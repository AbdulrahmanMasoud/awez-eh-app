'use client';

import { ApiClientProvider, isApiError } from '@awez/api';
import type { Locale } from '@awez/i18n';
import { I18nProvider } from '@awez/i18n/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { type ReactNode, useMemo, useState } from 'react';

import { browserApi } from '@/lib/browser-api';

/** A refusal is an answer, not a glitch: only a failed connection or a server fault is asked again. */
function shouldRetry(failures: number, error: unknown): boolean {
  if (isApiError(error) && error.status > 0 && error.status < 500) {
    return false;
  }

  return failures < 2;
}

export function Providers({ locale, children }: { locale: Locale; children: ReactNode }): ReactNode {
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: shouldRetry, refetchOnWindowFocus: false } } }),
  );
  const api = useMemo(() => browserApi(() => locale), [locale]);

  return (
    <I18nProvider locale={locale}>
      <QueryClientProvider client={queryClient}>
        <ApiClientProvider client={api}>{children}</ApiClientProvider>
      </QueryClientProvider>
    </I18nProvider>
  );
}
