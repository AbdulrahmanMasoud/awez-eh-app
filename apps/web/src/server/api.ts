import { type ApiClient, createApiClient } from '@awez/api';

import { serverConfig } from '@/config';

/** The API from the server: straight to it, with the session's token when there is one. */
export function serverApi(options: { token?: string | null | undefined; locale: string }): ApiClient {
  return createApiClient({
    baseUrl: serverConfig().apiUrl,
    locale: () => options.locale,
    token: () => options.token,
    fetch: (request) => fetch(request, { cache: 'no-store' }),
  });
}
