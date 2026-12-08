import { type ApiClient, createApiClient } from '@awez/api';

import { appConfig } from '@/config';

/**
 * The API from the browser: through the app's own proxy, which adds the token on the server.
 * There is no token on this side to send (CLAUDE.md rule 3).
 */
export function browserApi(locale: () => string): ApiClient {
  return createApiClient({
    // Queries run only in the browser; the placeholder keeps server rendering from needing a window.
    baseUrl: typeof window === 'undefined' ? 'http://localhost' : window.location.origin,
    locale,
    rewritePath: (path) => path.replace(/^\/api\//, `${appConfig.proxyPrefix}/`),
  });
}
