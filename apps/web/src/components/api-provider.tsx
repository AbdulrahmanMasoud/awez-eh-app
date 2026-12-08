'use client';

import { isApiError } from '@awez/api';
import { ApiClientProvider } from '@awez/api/react';
import { useI18n } from '@awez/i18n/react';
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

/**
 * The query cache and the proxied API client, for the interactive (signed-in) screens. Public
 * pages are drawn on the server and do not load it: it stays out of their first load
 * (CLAUDE.md, budgets).
 */
export function ApiProvider({ children }: { children: ReactNode }): ReactNode {
  const { locale } = useI18n();
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: shouldRetry, refetchOnWindowFocus: false } } }),
  );
  const api = useMemo(() => browserApi(() => locale), [locale]);

  return (
    <QueryClientProvider client={queryClient}>
      <ApiClientProvider client={api}>{children}</ApiClientProvider>
    </QueryClientProvider>
  );
}
