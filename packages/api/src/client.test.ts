import { describe, expect, it, vi } from 'vitest';

import { bodyOf, createApiClient, dataOf } from './client';
import { ApiError, clientErrorCodes } from './error';

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

function fetchAnswering(response: () => Response | Promise<Response>) {
  return vi.fn<(request: Request) => Promise<Response>>(async () => response());
}

describe('createApiClient', () => {
  it('sends a list filter the way the API reads it and leaves out what is empty', async () => {
    const fetch = fetchAnswering(() => json({ data: [], meta: { next_cursor: 'abc' } }));
    const client = createApiClient({ baseUrl: 'http://api.test', fetch });

    const body = bodyOf(
      await client.GET('/api/v1/properties', {
        params: { query: { type: ['apartment', 'villa'], purpose: 'rent', q: '', price_min: null, cursor: 'x y' } },
      }),
    );

    expect(body.meta?.next_cursor).toBe('abc');
    expect(decodeURIComponent(new URL(fetch.mock.calls[0]![0].url).search)).toBe(
      '?type[]=apartment&type[]=villa&purpose=rent&cursor=x+y',
    );
  });

  it('asks the API at its base URL, in JSON and in the language given', async () => {
    const fetch = fetchAnswering(() => json({ data: { phone_confirmation: 'code' } }));
    const client = createApiClient({ baseUrl: 'http://api.test', fetch, locale: () => 'en' });

    const config = dataOf(await client.GET('/api/v1/app/config'));

    const request = fetch.mock.calls[0]![0];

    expect(config.phone_confirmation).toBe('code');
    expect(request.url).toBe('http://api.test/api/v1/app/config');
    expect(request.headers.get('Accept')).toBe('application/json');
    expect(request.headers.get('Accept-Language')).toBe('en');
    expect(request.headers.has('Authorization')).toBe(false);
  });

  it('sends the token only when the caller holds one', async () => {
    const fetch = fetchAnswering(() => json({ data: {} }));
    const client = createApiClient({ baseUrl: 'http://api.test', fetch, token: () => 'a-token' });

    await client.GET('/api/v1/me');

    expect(fetch.mock.calls[0]![0].headers.get('Authorization')).toBe('Bearer a-token');
  });

  it('rewrites the path for the website proxy and keeps the query', async () => {
    const fetch = fetchAnswering(() => json({ data: [] }));
    const client = createApiClient({
      baseUrl: 'http://localhost:3020',
      fetch,
      rewritePath: (path) => path.replace(/^\/api\/v1/, '/api/proxy/v1'),
    });

    await client.GET('/api/v1/search', { params: { query: { q: 'سباك' } } });

    const url = new URL(fetch.mock.calls[0]![0].url);

    expect(url.pathname).toBe('/api/proxy/v1/search');
    expect(url.searchParams.get('q')).toBe('سباك');
  });

  it('keeps the method, the body and its header when a write is sent to the proxy', async () => {
    const fetch = fetchAnswering(() => json({ data: { name: 'منى' } }));
    const client = createApiClient({
      baseUrl: 'http://localhost:3020',
      fetch,
      rewritePath: (path) => path.replace(/^\/api\/v1/, '/api/proxy/v1'),
    });

    await client.PATCH('/api/v1/me', { body: { name: 'منى' } });

    const sent = fetch.mock.calls[0]![0];

    expect(sent.method).toBe('PATCH');
    expect(new URL(sent.url).pathname).toBe('/api/proxy/v1/me');
    expect(sent.headers.get('Content-Type')).toBe('application/json');
    await expect(sent.json()).resolves.toEqual({ name: 'منى' });
  });

  it('keeps the facts the API puts in `errors`, such as the tries left', async () => {
    const fetch = fetchAnswering(() =>
      json({ message: 'كود التأكيد غير صحيح.', code: 'verification_code_invalid', errors: { attempts_left: 4 } }, 422),
    );
    const client = createApiClient({ baseUrl: 'http://api.test', fetch });

    const error = await client
      .POST('/api/v1/me/phone/confirm', { body: { code: '111111' } })
      .catch((thrown: unknown) => thrown);

    expect((error as ApiError).numberDetail('attempts_left')).toBe(4);
    expect((error as ApiError).numberDetail('code')).toBeUndefined();
    expect((error as ApiError).fieldError('attempts_left')).toBeUndefined();
  });

  it('throws the API error with its code, status and field messages', async () => {
    const fetch = fetchAnswering(() =>
      json({ message: 'الاسم مطلوب', code: 'validation_failed', errors: { name: ['الاسم مطلوب'] } }, 422),
    );
    const client = createApiClient({ baseUrl: 'http://api.test', fetch });

    const error = await client.PATCH('/api/v1/me', { body: {} }).catch((thrown: unknown) => thrown);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ message: 'الاسم مطلوب', code: 'validation_failed', status: 422, isValidation: true });
    expect((error as ApiError).fieldError('name')).toBe('الاسم مطلوب');
    expect((error as ApiError).fieldError('district_id')).toBeUndefined();
  });

  it('names an answer that is not the API shape instead of guessing', async () => {
    const fetch = fetchAnswering(() => new Response('<html>Bad gateway</html>', { status: 502 }));
    const client = createApiClient({ baseUrl: 'http://api.test', fetch });

    const error = await client.GET('/api/v1/me').catch((thrown: unknown) => thrown);

    expect(error).toMatchObject({ code: clientErrorCodes.unexpected, status: 502, message: '' });
  });

  it('turns a failed connection into a network error', async () => {
    const fetch = fetchAnswering(() => Promise.reject(new TypeError('fetch failed')));
    const client = createApiClient({ baseUrl: 'http://api.test', fetch });

    const error = await client.GET('/api/v1/me').catch((thrown: unknown) => thrown);

    expect(error).toMatchObject({ code: clientErrorCodes.network, status: 0, isNetwork: true });
  });

  it('marks the statuses screens branch on', async () => {
    const statuses = { 401: 'isUnauthenticated', 403: 'isForbidden', 404: 'isNotFound' } as const;

    for (const [status, flag] of Object.entries(statuses)) {
      const error = await ApiError.fromResponse(json({ message: 'x', code: 'some_code' }, Number(status)));

      expect(error[flag]).toBe(true);
    }
  });

  it('calls a missing, forbidden or removed record gone, and nothing else', async () => {
    for (const status of [403, 404, 410]) {
      expect((await ApiError.fromResponse(json({ message: 'x', code: 'c' }, status))).isGone).toBe(true);
    }

    for (const status of [401, 422, 500]) {
      expect((await ApiError.fromResponse(json({ message: 'x', code: 'c' }, status))).isGone).toBe(false);
    }

    expect(ApiError.network().isGone).toBe(false);
  });
});

describe('dataOf', () => {
  it('refuses an answer with no data', () => {
    expect(() => dataOf({ data: {} })).toThrow(ApiError);
  });
});
