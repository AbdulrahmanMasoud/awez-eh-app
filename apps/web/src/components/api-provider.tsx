'use client';

import { isApiError } from '@awez/api';
import { ApiClientProvider } from '@awez/api/react';
import { useI18n } from '@awez/i18n/react';
import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { type ReactNode, useMemo, useState } from 'react';

import { browserApi } from '@/lib/browser-api';
import { sessionKey } from '@/lib/session';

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
  const [queryClient] = useState(() => {
    // A call refused as signed out means the session ended (the token was revoked, the account
    // deleted): the session is asked again, and the screen's guard takes the resident to sign in.
    const sessionEnded = (error: unknown): void => {
      if (isApiError(error) && error.isUnauthenticated) {
        void client.invalidateQueries({ queryKey: sessionKey });
      }
    };
    const client: QueryClient = new QueryClient({
      queryCache: new QueryCache({ onError: sessionEnded }),
      mutationCache: new MutationCache({ onError: sessionEnded }),
      defaultOptions: { queries: { retry: shouldRetry, refetchOnWindowFocus: false } },
    });

    return client;
  });
  const api = useMemo(() => browserApi(() => locale), [locale]);

  return (
    <QueryClientProvider client={queryClient}>
      <ApiClientProvider client={api}>{children}</ApiClientProvider>
    </QueryClientProvider>
  );
}
