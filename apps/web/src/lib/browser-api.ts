import { type ApiClient, ApiError, createApiClient } from '@awez/api';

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

/** A call to one of the app's own routes (`/api/auth/*`, `/api/locale`), with the API's errors. */
export async function appRoute<T>(path: string, locale: string, init: RequestInit = {}): Promise<T> {
  let response: Response;

  try {
    response = await fetch(path, {
      ...init,
      headers: { Accept: 'application/json', 'Accept-Language': locale, ...init.headers },
    });
  } catch {
    throw ApiError.network();
  }

  if (!response.ok) {
    throw await ApiError.fromResponse(response);
  }

  return (await response.json()) as T;
}

export function jsonBody(body: unknown): RequestInit {
  return { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
}
