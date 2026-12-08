'use client';

import { isApiError } from '@awez/api';
import { ApiClientProvider } from '@awez/api/react';
import { useI18n } from '@awez/i18n/react';
import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { type ReactNode, useEffect, useMemo, useState } from 'react';

import { browserApi } from '@/lib/browser-api';
import { keepOfflineCache, restoreOfflineCache } from '@/lib/offline-cache';
import { pushMessage } from '@/lib/push/worker';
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

  // The last data of the signed-in screens, for a bad connection (after the first draw, which
  // must match the server's).
  useEffect(() => {
    restoreOfflineCache(queryClient, Date.now());

    return keepOfflineCache(queryClient);
  }, [queryClient]);

  // A push arrived or was tapped (the service worker says so): what is on screen is read again.
  useEffect(() => {
    const worker = typeof navigator === 'undefined' ? undefined : navigator.serviceWorker;
    const onMessage = (event: MessageEvent<unknown>) => {
      if ((event.data as { type?: unknown } | null)?.type === pushMessage) {
        void queryClient.invalidateQueries();
      }
    };

    worker?.addEventListener('message', onMessage);

    return () => worker?.removeEventListener('message', onMessage);
  }, [queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      <ApiClientProvider client={api}>{children}</ApiClientProvider>
    </QueryClientProvider>
  );
}
