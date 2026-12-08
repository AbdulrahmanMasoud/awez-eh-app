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
    querySerializer: serializeQuery,
    fetch: async (request) => platformFetch(await rewritten(request, options)),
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

/**
 * The same request at another path. It is rebuilt field by field: handing a `Request` with a
 * body to the `Request` constructor loses the method or throws, depending on the platform, and
 * a body read here (JSON, or a multipart photo) is sent whole, with the header that describes it.
 */
async function rewritten(request: Request, options: ApiClientOptions): Promise<Request> {
  if (options.rewritePath === undefined) {
    return request;
  }

  const url = new URL(request.url);

  url.pathname = options.rewritePath(url.pathname);

  const hasBody = request.method !== 'GET' && request.method !== 'HEAD' && request.body !== null;

  return new Request(url, {
    method: request.method,
    headers: request.headers,
    signal: request.signal,
    credentials: request.credentials,
    ...(hasBody ? { body: await request.arrayBuffer() } : {}),
  });
}

/**
 * A query as the API reads it: a list is `name[]=a&name[]=b` (Laravel takes no repeated bare
 * names), and what is empty is left out, so a cleared filter is not sent as an empty value.
 */
export function serializeQuery(query: Record<string, unknown>): string {
  const params = new URLSearchParams();

  for (const [name, value] of Object.entries(query)) {
    for (const item of Array.isArray(value) ? value : [value]) {
      if (item !== undefined && item !== null && item !== '') {
        params.append(Array.isArray(value) ? `${name}[]` : name, String(item));
      }
    }
  }

  return params.toString();
}

/** The whole body of an answer the client already checked: a list's rows with its `meta`. */
export function bodyOf<T>(result: { data?: T | undefined }): T {
  if (result.data === undefined) {
    throw new ApiError('', 'unexpected_response', 0);
  }

  return result.data;
}

/** The `data` of an answer the client already checked. */
export function dataOf<T>(result: { data?: { data?: T } | undefined }): T {
  const data = result.data?.data;

  if (data === undefined) {
    throw new ApiError('', 'unexpected_response', 0);
  }

  return data;
}
