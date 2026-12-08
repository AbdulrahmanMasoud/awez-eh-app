import { http, HttpResponse, type HttpHandler } from 'msw';

import { account, appConfig, errors } from './fixtures.ts';

/** The token the mocked API knows. Anything else is a guest. */
export const knownToken = 'e2e-known-token';

export function hasKnownToken(request: Request): boolean {
  return request.headers.get('authorization') === `Bearer ${knownToken}`;
}

/**
 * The mocked API under a prefix: `/api/v1` for the stand-in server the end-to-end suite runs
 * the app against, `/api/proxy/v1` for component tests, which see what the browser sees.
 */
export function apiHandlers(prefix: string, isSignedIn: (request: Request) => boolean): HttpHandler[] {
  const path = (rest: string) => `*${prefix}${rest}`;

  return [
    http.get(path('/app/config'), () => HttpResponse.json({ data: appConfig })),
    http.get(path('/me'), ({ request }) =>
      isSignedIn(request)
        ? HttpResponse.json({ data: account })
        : HttpResponse.json(errors.unauthenticated, { status: 401 }),
    ),
    http.post(path('/auth/sign-out'), () => new HttpResponse(null, { status: 204 })),
  ];
}
