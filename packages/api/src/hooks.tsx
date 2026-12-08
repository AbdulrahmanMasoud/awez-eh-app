'use client';

import { type UseQueryResult, useQuery } from '@tanstack/react-query';
import { type ReactNode, createContext, useContext } from 'react';

import { type ApiClient, dataOf } from './client';
import type { ApiError } from './error';
import { queryKeys } from './keys';
import type { AppConfig } from './types';

declare module '@tanstack/react-query' {
  /** Every query and mutation of the apps fails with an `ApiError`: the client throws nothing else. */
  interface Register {
    defaultError: ApiError;
  }
}

const ApiClientContext = createContext<ApiClient | null>(null);

/** Gives the hooks their client: each app builds its own (the proxy on the web, a token on a phone). */
export function ApiClientProvider({ client, children }: { client: ApiClient; children: ReactNode }): ReactNode {
  return <ApiClientContext value={client}>{children}</ApiClientContext>;
}

export function useApiClient(): ApiClient {
  const client = useContext(ApiClientContext);

  if (client === null) {
    throw new Error('useApiClient needs an ApiClientProvider above it.');
  }

  return client;
}

/** A hook's language is part of its key: the API translates what it answers. */
export function useAppConfig(locale: string): UseQueryResult<AppConfig, ApiError> {
  const client = useApiClient();

  return useQuery<AppConfig, ApiError>({
    queryKey: [...queryKeys.appConfig(), locale],
    queryFn: async ({ signal }) => dataOf(await client.GET('/api/v1/app/config', { signal })),
    staleTime: 5 * 60 * 1000,
  });
}
