import { type ApiClient, createApiClient } from '@awez/api';

import { serverConfig } from '@/config';

/** The API from the server: straight to it, with the session's token when there is one. */
export function serverApi(options: {
  token?: string | null | undefined;
  locale: string;
  /**
   * Seconds an answer may be reused for every visitor: only for what the API itself calls
   * cached (the option lists), and never with a token.
   */
  revalidate?: number;
}): ApiClient {
  const shared = options.revalidate !== undefined && !options.token;

  return createApiClient({
    baseUrl: serverConfig().apiUrl,
    locale: () => options.locale,
    token: () => options.token,
    fetch: (request) =>
      fetch(request, shared ? { next: { revalidate: options.revalidate ?? 0 } } : { cache: 'no-store' }),
  });
}
