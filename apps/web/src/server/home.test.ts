// @vitest-environment node
import type * as React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { appConfig, errors } from '@/test/fixtures';

// `cache` only remembers within one server render; here each call asks again.
vi.mock('react', async (original) => ({ ...(await original<typeof React>()), cache: <T>(fn: T) => fn }));

const apiFetch = vi.fn<(request: Request) => Promise<Response>>();

vi.stubGlobal('fetch', (request: Request) => apiFetch(request));
vi.stubEnv('AWEZ_API_URL', 'http://api.test');

afterEach(() => apiFetch.mockReset());

describe('loadHome', () => {
  it('asks the API as a guest, in the language of the page', async () => {
    apiFetch.mockResolvedValue(Response.json({ data: appConfig }));

    const { loadHome } = await import('./home');
    const home = await loadHome('en');

    const request = apiFetch.mock.calls[0]![0];

    expect(home).toEqual({ ok: true, config: appConfig });
    expect(request.url).toBe('http://api.test/api/v1/app/config');
    expect(request.headers.get('Accept-Language')).toBe('en');
    expect(request.headers.has('Authorization')).toBe(false);
  });

  it('gives a failure of the API as data, with its message', async () => {
    apiFetch.mockResolvedValue(Response.json(errors.serverError, { status: 500 }));

    const { loadHome } = await import('./home');

    await expect(loadHome('ar')).resolves.toEqual({
      ok: false,
      message: errors.serverError.message,
      unreachable: false,
    });
  });

  it('says the API could not be reached', async () => {
    apiFetch.mockRejectedValue(new TypeError('fetch failed'));

    const { loadHome } = await import('./home');

    await expect(loadHome('ar')).resolves.toEqual({ ok: false, message: '', unreachable: true });
  });
});
