import createClient, { type Client } from 'openapi-fetch';

import { ApiError } from './error';
import type { paths } from './schema';

export type ApiClient = Client<paths>;

export interface ApiClientOptions {
  /**
   * What comes before `/api/v1/...`: the API's origin on a server or a phone; in the browser the
   * website's own origin, where `rewritePath` sends the call to its proxy.
   */
  readonly baseUrl: string;
  /** The fetch to use: the platform's when left out. It is always handed a whole `Request`. */
  readonly fetch?: (request: Request) => Promise<Response>;
  /** The language to ask the API's messages in, read at each call. */
  readonly locale?: () => string;
  /** The Sanctum token, where the caller holds it (a server, a phone). Never in a browser. */
  readonly token?: () => string | null | undefined;
  /** Changes the path before the call: the website's browser side turns `/api/v1` into its proxy. */
  readonly rewritePath?: (path: string) => string;
}

/**
 * The typed client. Any answer that is not a success is thrown as an `ApiError`, so a caller
 * reads `data` or catches: there is no third state to forget.
 */
export function createApiClient(options: ApiClientOptions): ApiClient {
  const platformFetch = options.fetch ?? ((request: Request) => globalThis.fetch(request));

  const client = createClient<paths>({
    baseUrl: options.baseUrl,
    fetch: (request) => platformFetch(rewritten(request, options)),
  });

  client.use({
    onRequest({ request }) {
      request.headers.set('Accept', 'application/json');

      const locale = options.locale?.();

      if (locale !== undefined && !request.headers.has('Accept-Language')) {
        request.headers.set('Accept-Language', locale);
      }

      const token = options.token?.();

      if (token) {
        request.headers.set('Authorization', `Bearer ${token}`);
      }

      return request;
    },
    async onResponse({ response }) {
      if (!response.ok) {
        throw await ApiError.fromResponse(response);
      }

      return response;
    },
    onError({ error }) {
      return error instanceof ApiError ? error : ApiError.network();
    },
  });

  return client;
}

function rewritten(request: Request, options: ApiClientOptions): Request {
  if (options.rewritePath === undefined) {
    return request;
  }

  const url = new URL(request.url);

  url.pathname = options.rewritePath(url.pathname);

  return new Request(url, request);
}

/** The `data` of an answer the client already checked. */
export function dataOf<T>(result: { data?: { data?: T } | undefined }): T {
  const data = result.data?.data;

  if (data === undefined) {
    throw new ApiError('', 'unexpected_response', 0);
  }

  return data;
}
