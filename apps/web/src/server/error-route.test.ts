// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const reportBrowserError = vi.fn<(...args: unknown[]) => Promise<void>>();

vi.mock('@/server/sentry', () => ({ reportBrowserError: (...args: unknown[]) => reportBrowserError(...args) }));

const site = 'https://awez.test';
const report = { kind: 'error', message: 'boom', path: '/search' };
let address = 0;

/** Each report from its own address, so the per-address limit only bites where a test means it. */
function send(headers: Record<string, string> = {}, from = `10.0.0.${++address}`): Request {
  const body = JSON.stringify(report);

  return new Request(`${site}/api/errors`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'content-length': String(body.length),
      'sec-fetch-site': 'same-origin',
      'x-forwarded-for': from,
      ...headers,
    },
    body,
  });
}

beforeEach(() => {
  reportBrowserError.mockReset();
  reportBrowserError.mockResolvedValue(undefined);
  vi.stubEnv('AWEZ_SITE_URL', site);
  vi.stubEnv('AWEZ_SENTRY_DSN', 'https://public@sentry.test/1');
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('POST /api/errors', () => {
  it("forwards this site's report", async () => {
    const { POST } = await import('@/app/api/errors/route');
    const answer = await POST(send());

    expect(answer.status).toBe(204);
    expect(reportBrowserError).toHaveBeenCalledTimes(1);
    expect(reportBrowserError.mock.calls[0]?.[1]).toEqual(report);
  });

  it('sends nothing when Sentry is not configured', async () => {
    vi.stubEnv('AWEZ_SENTRY_DSN', '');
    const { POST } = await import('@/app/api/errors/route');

    expect((await POST(send())).status).toBe(204);
    expect(reportBrowserError).not.toHaveBeenCalled();
  });

  it('drops a report from another site, or too large', async () => {
    const { POST } = await import('@/app/api/errors/route');

    await POST(send({ 'sec-fetch-site': 'cross-site', origin: 'https://elsewhere.test' }));
    await POST(send({ 'content-length': '20000' }));

    expect(reportBrowserError).not.toHaveBeenCalled();
  });

  it('takes at most five a minute from one address', async () => {
    const { POST } = await import('@/app/api/errors/route');

    for (let attempt = 0; attempt < 7; attempt += 1) {
      await POST(send({}, '192.0.2.7'));
    }

    expect(reportBrowserError).toHaveBeenCalledTimes(5);
  });
});
