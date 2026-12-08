import { errorResponse, isCrossSite, noStore } from './responses';

const methods = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']);

/** What the browser may say to the API. Its cookies and everything else stay here. */
const forwardedRequestHeaders = ['accept-language', 'content-type', 'x-request-id'] as const;

/** What the API may say back. `Set-Cookie` is never one of them. */
const forwardedResponseHeaders = ['content-type', 'retry-after', 'x-request-id'] as const;

export interface ProxyDependencies {
  readonly apiUrl: string;
  readonly token: string | null;
  readonly fetch: (request: Request) => Promise<Response>;
}

/**
 * Forwards a browser call to `/api/v1/...` with the session's token added (CLAUDE.md rule 3).
 *
 * Two kinds of path are refused before anything is reached: one outside `/api/v1`, and the
 * API's own sign-in endpoints, whose answer carries the token; those go through `/api/auth/*`,
 * which keeps it.
 */
export async function forwardToApi(
  request: Request,
  segments: readonly string[],
  deps: ProxyDependencies,
): Promise<Response> {
  if (!methods.has(request.method) || !isApiPath(segments)) {
    return errorResponse(request, 404, 'not_found', 'state.notFoundTitle');
  }

  if (request.method !== 'GET' && isCrossSite(request)) {
    return errorResponse(request, 403, 'cross_site_request', 'state.errorFallback');
  }

  const target = new URL(`${deps.apiUrl}/api/${segments.map(encodeURIComponent).join('/')}`);

  target.search = new URL(request.url).search;

  const headers = new Headers({ Accept: 'application/json' });

  for (const name of forwardedRequestHeaders) {
    const value = request.headers.get(name);

    if (value !== null) {
      headers.set(name, value);
    }
  }

  if (!headers.has('x-request-id')) {
    headers.set('x-request-id', crypto.randomUUID());
  }

  if (deps.token !== null) {
    headers.set('Authorization', `Bearer ${deps.token}`);
  }

  const hasBody = request.method !== 'GET' && request.body !== null;

  let answer: Response;

  try {
    answer = await deps.fetch(
      new Request(target, {
        method: request.method,
        headers,
        redirect: 'manual',
        // The body is streamed through as it is: JSON, or multipart with its boundary.
        ...(hasBody ? { body: request.body, duplex: 'half' } : {}),
      } as RequestInit),
    );
  } catch {
    return errorResponse(request, 502, 'api_unreachable', 'state.errorFallback');
  }

  const responseHeaders = new Headers(noStore);

  for (const name of forwardedResponseHeaders) {
    const value = answer.headers.get(name);

    if (value !== null) {
      responseHeaders.set(name, value);
    }
  }

  const empty = answer.status === 204 || answer.status === 304;

  return new Response(empty ? null : answer.body, { status: answer.status, headers: responseHeaders });
}

function isApiPath(segments: readonly string[]): boolean {
  if (segments[0] !== 'v1' || segments.length < 2) {
    return false;
  }

  if (segments.some((segment) => segment === '' || segment === '.' || segment === '..' || /[\\/]/.test(segment))) {
    return false;
  }

  return segments[1] !== 'auth';
}
