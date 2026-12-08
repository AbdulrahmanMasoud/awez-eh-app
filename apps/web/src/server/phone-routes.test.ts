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

const token = '9|secret-sanctum-token';
const account = { id: 'u-2', name: 'مستخدم جديد', phone: '+201011111111', needs_phone: false };
const challenge = '019b2a6e-1c4d-7e2f-9a3b-4c5d6e7f8a90';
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
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('POST /api/auth/phone/start', () => {
  it('asks the API to start and answers what the page does next', async () => {
    const started = { method: 'code', length: 6, expires_at: '2026-12-15T18:10:00Z' };
    apiFetch.mockResolvedValue(Response.json({ data: started }, { status: 201 }));

    const { POST } = await import('@/app/api/auth/phone/start/route');
    const response = await POST(post('/api/auth/phone/start', { phone: '01011111111' }));
    const sent = apiFetch.mock.calls[0]![0];

    expect(sent.url).toBe('http://api.test/api/v1/auth/phone/start');
    await expect(sent.json()).resolves.toEqual({ phone: '01011111111' });
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    await expect(response.json()).resolves.toEqual({ data: started });
    expect(jar.size).toBe(0);
  });

  it('passes a refusal on as the API says it', async () => {
    apiFetch.mockResolvedValue(
      Response.json(
        { message: 'هذا الرقم غير مسموح له بالدخول الآن.', code: 'phone_not_allowed', errors: {} },
        { status: 403 },
      ),
    );

    const { POST } = await import('@/app/api/auth/phone/start/route');
    const response = await POST(post('/api/auth/phone/start', { phone: '01022222222' }));

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toMatchObject({ code: 'phone_not_allowed' });
  });

  it.each([[{}], [{ phone: 7 }], [{ phone: '' }], [{ phone: '0'.repeat(40) }]])(
    'refuses %j without asking the API',
    async (body) => {
      const { POST } = await import('@/app/api/auth/phone/start/route');

      expect((await POST(post('/api/auth/phone/start', body))).status).toBe(422);
      expect(apiFetch).not.toHaveBeenCalled();
    },
  );

  it('refuses another site', async () => {
    const { POST } = await import('@/app/api/auth/phone/start/route');
    const response = await POST(
      post('/api/auth/phone/start', { phone: '01011111111' }, { Origin: 'https://evil.example' }),
    );

    expect(response.status).toBe(403);
    expect(apiFetch).not.toHaveBeenCalled();
  });
});

describe('POST /api/auth/phone/verify', () => {
  it('signs in with the code, keeps the token in the httpOnly cookie and never answers with it', async () => {
    apiFetch.mockResolvedValue(Response.json({ data: { token, user: account, needs_phone: false } }, { status: 201 }));

    const { POST } = await import('@/app/api/auth/phone/verify/route');
    const response = await POST(post('/api/auth/phone/verify', { phone: '01011111111', code: '48291377' }));
    const text = await response.text();
    const sent = apiFetch.mock.calls[0]![0];

    expect(sent.url).toBe('http://api.test/api/v1/auth/phone/verify');
    await expect(sent.json()).resolves.toEqual({ phone: '01011111111', code: '48291377', device_name: 'web' });
    expect(JSON.parse(text)).toEqual({ data: { signed_in: true, user: account, needs_phone: false, created: true } });
    expect(text).not.toContain(token);
    expect(jar.get(appConfig.sessionCookie)).toMatchObject({
      value: token,
      options: { httpOnly: true, sameSite: 'lax' },
    });
  });

  it('passes a wrong code on with its tries left, and starts no session', async () => {
    apiFetch.mockResolvedValue(
      Response.json(
        { message: 'الكود غير صحيح.', code: 'verification_code_invalid', errors: { attempts_left: 4 } },
        { status: 422 },
      ),
    );

    const { POST } = await import('@/app/api/auth/phone/verify/route');
    const response = await POST(post('/api/auth/phone/verify', { phone: '01011111111', code: '000000' }));

    expect(response.status).toBe(422);
    await expect(response.json()).resolves.toMatchObject({
      code: 'verification_code_invalid',
      errors: { attempts_left: 4 },
    });
    expect(jar.size).toBe(0);
  });

  it.each([[{ phone: '01011111111' }], [{ phone: '01011111111', code: '12a456' }], [{ code: '123456' }]])(
    'refuses %j without asking the API',
    async (body) => {
      const { POST } = await import('@/app/api/auth/phone/verify/route');

      expect((await POST(post('/api/auth/phone/verify', body))).status).toBe(422);
      expect(apiFetch).not.toHaveBeenCalled();
    },
  );
});

describe('POST /api/auth/phone/challenge', () => {
  it('says "waiting" while the WhatsApp message has not arrived', async () => {
    apiFetch.mockResolvedValue(
      Response.json({ data: { status: 'pending', expires_at: '2026-12-15T18:10:00Z' } }, { status: 202 }),
    );

    const { POST } = await import('@/app/api/auth/phone/challenge/route');
    const response = await POST(post('/api/auth/phone/challenge', { challenge_id: challenge }));
    const sent = apiFetch.mock.calls[0]![0];

    expect(sent.method).toBe('GET');
    expect(sent.url).toBe(`http://api.test/api/v1/auth/phone/challenges/${challenge}?device_name=web`);
    expect(response.status).toBe(202);
    await expect(response.json()).resolves.toEqual({
      data: { signed_in: false, user: null, needs_phone: false, pending: true },
    });
    expect(jar.size).toBe(0);
  });

  it('keeps the token once it comes, and answers the account only', async () => {
    apiFetch.mockResolvedValue(Response.json({ data: { token, user: account, needs_phone: false } }, { status: 200 }));

    const { POST } = await import('@/app/api/auth/phone/challenge/route');
    const response = await POST(post('/api/auth/phone/challenge', { challenge_id: challenge }));
    const text = await response.text();

    expect(JSON.parse(text)).toEqual({ data: { signed_in: true, user: account, needs_phone: false } });
    expect(text).not.toContain(token);
    expect(jar.get(appConfig.sessionCookie)?.value).toBe(token);
  });

  it('refuses an id that is not one, without asking the API', async () => {
    const { POST } = await import('@/app/api/auth/phone/challenge/route');

    expect((await POST(post('/api/auth/phone/challenge', { challenge_id: '../me' }))).status).toBe(422);
    expect(apiFetch).not.toHaveBeenCalled();
  });
});
