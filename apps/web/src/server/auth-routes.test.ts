// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { appConfig } from '@/config';

/** The cookie jar the route handlers write to, in place of Next's. */
const jar = new Map<string, { value: string; options: Record<string, unknown> }>();

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)!.value } : undefined),
    set: (name: string, value: string, options: Record<string, unknown>) => jar.set(name, { value, options }),
    delete: (name: string) => jar.delete(name),
  }),
}));

const token = '7|secret-sanctum-token';
const account = { id: 'u-1', name: 'منى', email: 'mona@example.com', needs_phone: true };
const apiFetch = vi.fn<(request: Request) => Promise<Response>>();

function post(path: string, body?: unknown, headers: Record<string, string> = {}): Request {
  return new Request(`http://localhost:3020${path}`, {
    method: 'POST',
    headers: { host: 'localhost:3020', 'Content-Type': 'application/json', ...headers },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

beforeEach(() => {
  jar.clear();
  apiFetch.mockReset();
  vi.stubGlobal('fetch', (input: Request) => apiFetch(input));
  vi.stubEnv('AWEZ_API_URL', 'http://api.test');
  vi.stubEnv('AWEZ_FAKE_SIGN_IN', 'true');
  vi.stubEnv('NODE_ENV', 'development');
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('POST /api/auth/fake', () => {
  it('signs in at the API, keeps the token in an httpOnly cookie and never answers with it', async () => {
    apiFetch.mockResolvedValue(Response.json({ data: { token, user: account, needs_phone: true } }, { status: 201 }));

    const { POST } = await import('@/app/api/auth/fake/route');
    const response = await POST(post('/api/auth/fake', { email: 'mona@example.com' }));
    const text = await response.text();

    const sent = apiFetch.mock.calls[0]![0];

    expect(sent.url).toBe('http://api.test/api/v1/auth/google');
    await expect(sent.json()).resolves.toEqual({ id_token: 'fake:mona@example.com', device_name: 'web' });

    expect(response.status).toBe(200);
    // 201 from the API: the account is new, and the app shows its onboarding.
    expect(JSON.parse(text)).toEqual({ data: { signed_in: true, user: account, needs_phone: true, created: true } });
    expect(text).not.toContain(token);
    expect(response.headers.get('Set-Cookie') ?? '').not.toContain(token);
    expect(response.headers.get('Cache-Control')).toBe('no-store');

    expect(jar.get(appConfig.sessionCookie)).toMatchObject({
      value: token,
      options: { httpOnly: true, sameSite: 'lax', path: '/', secure: false },
    });
  });

  it('marks the cookie Secure on a real host', async () => {
    apiFetch.mockResolvedValue(Response.json({ data: { token, user: account } }, { status: 201 }));

    const { POST } = await import('@/app/api/auth/fake/route');

    await POST(post('/api/auth/fake', { email: 'mona@example.com' }, { host: 'staging.awez.example' }));

    expect(jar.get(appConfig.sessionCookie)?.options.secure).toBe(true);
  });

  it.each([
    ['production', { NODE_ENV: 'production', AWEZ_FAKE_SIGN_IN: 'true' }],
    ['the switch off', { NODE_ENV: 'development', AWEZ_FAKE_SIGN_IN: 'false' }],
  ])('does not exist in %s', async (_name, env) => {
    for (const [name, value] of Object.entries(env)) {
      vi.stubEnv(name, value);
    }

    const { POST } = await import('@/app/api/auth/fake/route');
    const response = await POST(post('/api/auth/fake', { email: 'mona@example.com' }));

    expect(response.status).toBe(404);
    expect(apiFetch).not.toHaveBeenCalled();
    expect(jar.size).toBe(0);
  });

  it.each([[{}], [{ email: 'not-an-email' }], [{ email: 'a@b.c:extra' }], [{ email: 7 }]])(
    'refuses %j without asking the API',
    async (body) => {
      const { POST } = await import('@/app/api/auth/fake/route');
      const response = await POST(post('/api/auth/fake', body));

      expect(response.status).toBe(422);
      expect(apiFetch).not.toHaveBeenCalled();
    },
  );

  it('passes the API refusal on and starts no session', async () => {
    apiFetch.mockResolvedValue(
      Response.json({ message: 'الحساب موقوف', code: 'account_suspended', errors: {} }, { status: 403 }),
    );

    const { POST } = await import('@/app/api/auth/fake/route');
    const response = await POST(post('/api/auth/fake', { email: 'mona@example.com' }));

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({ message: 'الحساب موقوف', code: 'account_suspended', errors: {} });
    expect(jar.size).toBe(0);
  });

  it('refuses another site', async () => {
    const { POST } = await import('@/app/api/auth/fake/route');
    const response = await POST(
      post('/api/auth/fake', { email: 'mona@example.com' }, { Origin: 'https://evil.example' }),
    );

    expect(response.status).toBe(403);
    expect(apiFetch).not.toHaveBeenCalled();
  });
});

describe('GET /api/auth/session', () => {
  const get = () => new Request('http://localhost:3020/api/auth/session', { headers: { host: 'localhost:3020' } });

  it('says nobody is signed in without asking the API', async () => {
    const { GET } = await import('@/app/api/auth/session/route');
    const response = await GET(get());

    await expect(response.json()).resolves.toEqual({ data: { signed_in: false, user: null, needs_phone: false } });
    expect(apiFetch).not.toHaveBeenCalled();
  });

  it('answers with the account of the token, and not the token', async () => {
    jar.set(appConfig.sessionCookie, { value: token, options: {} });
    apiFetch.mockResolvedValue(Response.json({ data: account }));

    const { GET } = await import('@/app/api/auth/session/route');
    const response = await GET(get());
    const text = await response.text();

    expect(apiFetch.mock.calls[0]![0].headers.get('Authorization')).toBe(`Bearer ${token}`);
    expect(JSON.parse(text)).toEqual({ data: { signed_in: true, user: account, needs_phone: true } });
    expect(text).not.toContain(token);
  });

  it('drops a cookie the API no longer knows', async () => {
    jar.set(appConfig.sessionCookie, { value: token, options: {} });
    apiFetch.mockResolvedValue(Response.json({ message: 'x', code: 'unauthenticated', errors: {} }, { status: 401 }));

    const { GET } = await import('@/app/api/auth/session/route');
    const response = await GET(get());

    await expect(response.json()).resolves.toMatchObject({ data: { signed_in: false } });
    expect(jar.has(appConfig.sessionCookie)).toBe(false);
  });

  it('keeps the session when the API is only unreachable', async () => {
    jar.set(appConfig.sessionCookie, { value: token, options: {} });
    apiFetch.mockRejectedValue(new TypeError('fetch failed'));

    const { GET } = await import('@/app/api/auth/session/route');
    const response = await GET(get());

    expect(response.status).toBe(502);
    expect(jar.has(appConfig.sessionCookie)).toBe(true);
  });
});

describe('POST /api/auth/sign-out', () => {
  it('deletes the token at the API and the cookie', async () => {
    jar.set(appConfig.sessionCookie, { value: token, options: {} });
    apiFetch.mockResolvedValue(new Response(null, { status: 204 }));

    const { POST } = await import('@/app/api/auth/sign-out/route');
    const response = await POST(post('/api/auth/sign-out'));

    const sent = apiFetch.mock.calls[0]![0];

    expect(sent.url).toBe('http://api.test/api/v1/auth/sign-out');
    expect(sent.headers.get('Authorization')).toBe(`Bearer ${token}`);
    expect(jar.has(appConfig.sessionCookie)).toBe(false);
    await expect(response.json()).resolves.toMatchObject({ data: { signed_in: false, user: null } });
  });

  it('still drops the cookie when the API cannot be reached', async () => {
    jar.set(appConfig.sessionCookie, { value: token, options: {} });
    apiFetch.mockRejectedValue(new TypeError('fetch failed'));

    const { POST } = await import('@/app/api/auth/sign-out/route');
    const response = await POST(post('/api/auth/sign-out'));

    expect(response.status).toBe(200);
    expect(jar.has(appConfig.sessionCookie)).toBe(false);
  });
});

describe('the proxy route', () => {
  it('drops the cookie when the API answers 401 to its token', async () => {
    jar.set(appConfig.sessionCookie, { value: token, options: {} });
    apiFetch.mockResolvedValue(Response.json({ message: 'x', code: 'unauthenticated', errors: {} }, { status: 401 }));

    const { GET } = await import('@/app/api/proxy/[...path]/route');
    const response = await GET(
      new Request('http://localhost:3020/api/proxy/v1/me', { headers: { host: 'localhost:3020' } }),
      {
        params: Promise.resolve({ path: ['v1', 'me'] }),
      },
    );

    expect(response.status).toBe(401);
    expect(jar.has(appConfig.sessionCookie)).toBe(false);
  });
});

describe('POST /api/locale', () => {
  it('remembers English and refuses a language we do not have', async () => {
    const { POST } = await import('@/app/api/locale/route');

    expect((await POST(post('/api/locale', { locale: 'en' }))).status).toBe(200);
    expect(jar.get(appConfig.localeCookie)?.value).toBe('en');
    expect((await POST(post('/api/locale', { locale: 'fr' }))).status).toBe(422);
    expect(jar.get(appConfig.localeCookie)?.value).toBe('en');
  });
});

describe('POST /api/auth/google', () => {
  const credential = 'eyJhbGciOiJSUzI1NiJ9.google-id-token';

  beforeEach(() => vi.stubEnv('AWEZ_GOOGLE_CLIENT_ID', 'web-client.apps.googleusercontent.com'));

  it('exchanges Google’s ID token at the API and keeps the Sanctum token in the cookie', async () => {
    apiFetch.mockResolvedValue(Response.json({ data: { token, user: account, needs_phone: false } }, { status: 200 }));

    const { POST } = await import('@/app/api/auth/google/route');
    const response = await POST(post('/api/auth/google', { credential }));
    const text = await response.text();

    await expect(apiFetch.mock.calls[0]![0].json()).resolves.toEqual({ id_token: credential, device_name: 'web' });
    expect(JSON.parse(text)).toEqual({ data: { signed_in: true, user: account, needs_phone: false } });
    expect(text).not.toContain(token);
    expect(jar.get(appConfig.sessionCookie)).toMatchObject({ value: token, options: { httpOnly: true } });
  });

  it('does not exist until a client id is configured', async () => {
    vi.stubEnv('AWEZ_GOOGLE_CLIENT_ID', '');

    const { POST } = await import('@/app/api/auth/google/route');
    const response = await POST(post('/api/auth/google', { credential }));

    expect(response.status).toBe(404);
    expect(apiFetch).not.toHaveBeenCalled();
  });

  it.each([[{}], [{ credential: '' }], [{ credential: 7 }], [{ credential: 'fake:mona@example.com' }]])(
    'refuses %j without asking the API',
    async (body) => {
      const { POST } = await import('@/app/api/auth/google/route');
      const response = await POST(post('/api/auth/google', body));

      expect(response.status).toBe(422);
      expect(apiFetch).not.toHaveBeenCalled();
    },
  );

  it('passes on a token the API does not accept, and starts no session', async () => {
    apiFetch.mockResolvedValue(
      Response.json({ message: 'تعذّر التحقق', code: 'invalid_identity_token', errors: {} }, { status: 401 }),
    );

    const { POST } = await import('@/app/api/auth/google/route');
    const response = await POST(post('/api/auth/google', { credential }));

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toMatchObject({ code: 'invalid_identity_token' });
    expect(jar.size).toBe(0);
  });

  it('refuses another site', async () => {
    const { POST } = await import('@/app/api/auth/google/route');
    const response = await POST(post('/api/auth/google', { credential }, { Origin: 'https://evil.example' }));

    expect(response.status).toBe(403);
    expect(apiFetch).not.toHaveBeenCalled();
  });
});

describe('POST /api/auth/delete-account', () => {
  it('deletes the account at the API, then the cookie', async () => {
    jar.set(appConfig.sessionCookie, { value: token, options: {} });
    apiFetch.mockResolvedValue(new Response(null, { status: 204 }));

    const { POST } = await import('@/app/api/auth/delete-account/route');
    const response = await POST(post('/api/auth/delete-account'));
    const sent = apiFetch.mock.calls[0]![0];

    expect(sent.method).toBe('DELETE');
    expect(sent.url).toBe('http://api.test/api/v1/me');
    expect(sent.headers.get('Authorization')).toBe(`Bearer ${token}`);
    expect(jar.has(appConfig.sessionCookie)).toBe(false);
    await expect(response.json()).resolves.toMatchObject({ data: { signed_in: false, user: null } });
  });

  it('keeps the session when the API refuses', async () => {
    jar.set(appConfig.sessionCookie, { value: token, options: {} });
    apiFetch.mockResolvedValue(
      Response.json({ message: 'لازم يفضل مدير نظام واحد', code: 'last_super_admin', errors: {} }, { status: 409 }),
    );

    const { POST } = await import('@/app/api/auth/delete-account/route');
    const response = await POST(post('/api/auth/delete-account'));

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toMatchObject({ code: 'last_super_admin' });
    expect(jar.has(appConfig.sessionCookie)).toBe(true);
  });

  it('refuses another site', async () => {
    jar.set(appConfig.sessionCookie, { value: token, options: {} });

    const { POST } = await import('@/app/api/auth/delete-account/route');
    const response = await POST(post('/api/auth/delete-account', undefined, { Origin: 'https://evil.example' }));

    expect(response.status).toBe(403);
    expect(apiFetch).not.toHaveBeenCalled();
    expect(jar.has(appConfig.sessionCookie)).toBe(true);
  });
});
