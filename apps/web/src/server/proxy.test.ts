// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';

import { forwardToApi } from './proxy';

const apiUrl = 'http://api.test';

function api(answer: () => Response = () => Response.json({ data: { id: '1' } })) {
  return vi.fn<(request: Request) => Promise<Response>>(async () => answer());
}

function browser(path: string, init: RequestInit = {}): Request {
  return new Request(`http://localhost:3020/api/proxy/${path}`, {
    ...init,
    headers: { host: 'localhost:3020', ...init.headers },
  });
}

describe('forwardToApi', () => {
  it('forwards the path, the query and the token of the session', async () => {
    const fetch = api();

    const response = await forwardToApi(browser('v1/search?q=%D8%B3%D8%A8%D8%A7%D9%83&near=1'), ['v1', 'search'], {
      apiUrl,
      token: 'the-token',
      fetch,
    });

    const forwarded = fetch.mock.calls[0]![0];

    expect(forwarded.url).toBe('http://api.test/api/v1/search?q=%D8%B3%D8%A8%D8%A7%D9%83&near=1');
    expect(forwarded.headers.get('Authorization')).toBe('Bearer the-token');
    expect(forwarded.headers.get('Accept')).toBe('application/json');
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    await expect(response.json()).resolves.toEqual({ data: { id: '1' } });
  });

  it('sends no Authorization for a guest', async () => {
    const fetch = api();

    await forwardToApi(browser('v1/app/config'), ['v1', 'app', 'config'], { apiUrl, token: null, fetch });

    expect(fetch.mock.calls[0]![0].headers.has('Authorization')).toBe(false);
  });

  it('forwards the language and the request id, and nothing else of the browser', async () => {
    const fetch = api();

    await forwardToApi(
      browser('v1/me', {
        headers: {
          'Accept-Language': 'en',
          'X-Request-Id': 'abc-123',
          Cookie: 'awez_session=the-token; other=1',
          Authorization: 'Bearer from-the-browser',
          'X-Forwarded-For': '10.0.0.1',
        },
      }),
      ['v1', 'me'],
      { apiUrl, token: null, fetch },
    );

    const headers = fetch.mock.calls[0]![0].headers;

    expect(headers.get('Accept-Language')).toBe('en');
    expect(headers.get('X-Request-Id')).toBe('abc-123');
    expect(headers.has('Cookie')).toBe(false);
    expect(headers.has('Authorization')).toBe(false);
    expect(headers.has('X-Forwarded-For')).toBe(false);
  });

  it('gives a request id when the browser sent none', async () => {
    const fetch = api();

    await forwardToApi(browser('v1/me'), ['v1', 'me'], { apiUrl, token: null, fetch });

    expect(fetch.mock.calls[0]![0].headers.get('X-Request-Id')).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('forwards a JSON body with its method', async () => {
    const fetch = api();

    await forwardToApi(
      browser('v1/me', {
        method: 'PATCH',
        body: JSON.stringify({ name: 'منى' }),
        headers: { 'Content-Type': 'application/json' },
      }),
      ['v1', 'me'],
      { apiUrl, token: 't', fetch },
    );

    const forwarded = fetch.mock.calls[0]![0];

    expect(forwarded.method).toBe('PATCH');
    expect(forwarded.headers.get('Content-Type')).toBe('application/json');
    await expect(forwarded.json()).resolves.toEqual({ name: 'منى' });
  });

  it('forwards a multipart body with its boundary', async () => {
    const fetch = api();
    const form = new FormData();

    form.set('file', new Blob(['photo-bytes'], { type: 'image/jpeg' }), 'photo.jpg');
    form.set('collection', 'photos');

    await forwardToApi(browser('v1/uploads', { method: 'POST', body: form }), ['v1', 'uploads'], {
      apiUrl,
      token: 't',
      fetch,
    });

    const forwarded = fetch.mock.calls[0]![0];
    const received = await forwarded.formData();

    expect(forwarded.headers.get('Content-Type')).toMatch(/^multipart\/form-data; boundary=/);
    expect(received.get('collection')).toBe('photos');
    await expect((received.get('file') as File).text()).resolves.toBe('photo-bytes');
  });

  it.each([
    ['a path outside /api/v1', ['v2', 'me']],
    ['the admin panel', ['admin']],
    ['the bare version', ['v1']],
    ['a path that climbs out', ['v1', '..', '..', 'admin']],
    ['an encoded slash', ['v1', 'me/../../admin']],
    ['the sign-in endpoint, whose answer carries the token', ['v1', 'auth', 'google']],
    ['the Apple sign-in endpoint', ['v1', 'auth', 'apple']],
    ['the phone sign-in, whose code answers the token', ['v1', 'auth', 'phone', 'verify']],
    ['the WhatsApp sign-in, whose challenge answers the token', ['v1', 'auth', 'phone', 'challenges', 'x']],
    ['the API sign-out, which must also drop the cookie', ['v1', 'auth', 'sign-out']],
  ])('answers 404 and reaches nothing for %s', async (_name, segments) => {
    const fetch = api();

    const response = await forwardToApi(browser(segments.join('/'), { method: 'POST' }), segments, {
      apiUrl,
      token: 't',
      fetch,
    });

    expect(response.status).toBe(404);
    expect(fetch).not.toHaveBeenCalled();
    await expect(response.json()).resolves.toMatchObject({ code: 'not_found', errors: {} });
  });

  it('refuses a write another site asks for', async () => {
    const fetch = api();

    const response = await forwardToApi(
      browser('v1/me', { method: 'DELETE', headers: { Origin: 'https://evil.example' } }),
      ['v1', 'me'],
      { apiUrl, token: 't', fetch },
    );

    expect(response.status).toBe(403);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('lets the app itself write', async () => {
    const fetch = api(() => new Response(null, { status: 204 }));

    const response = await forwardToApi(
      browser('v1/me', { method: 'DELETE', headers: { Origin: 'http://localhost:3020' } }),
      ['v1', 'me'],
      { apiUrl, token: 't', fetch },
    );

    expect(response.status).toBe(204);
    expect(response.body).toBeNull();
  });

  it('passes an API error on as it came and drops the API cookies', async () => {
    const fetch = api(
      () =>
        new Response(JSON.stringify({ message: 'سجّل دخولك الأول', code: 'unauthenticated', errors: {} }), {
          status: 401,
          headers: { 'Content-Type': 'application/json', 'Set-Cookie': 'laravel_session=x', 'X-Request-Id': 'r-1' },
        }),
    );

    const response = await forwardToApi(browser('v1/me'), ['v1', 'me'], { apiUrl, token: 'old', fetch });

    expect(response.status).toBe(401);
    expect(response.headers.has('Set-Cookie')).toBe(false);
    expect(response.headers.get('X-Request-Id')).toBe('r-1');
    await expect(response.json()).resolves.toMatchObject({ code: 'unauthenticated', message: 'سجّل دخولك الأول' });
  });

  it('answers in the API shape when the API cannot be reached', async () => {
    const fetch = vi.fn<(request: Request) => Promise<Response>>(() => Promise.reject(new TypeError('fetch failed')));

    const response = await forwardToApi(browser('v1/me', { headers: { 'Accept-Language': 'en' } }), ['v1', 'me'], {
      apiUrl,
      token: null,
      fetch,
    });

    expect(response.status).toBe(502);
    await expect(response.json()).resolves.toMatchObject({
      code: 'api_unreachable',
      message: expect.stringMatching(/\w/),
    });
  });
});
