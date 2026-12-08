import { type Page, expect, test } from '@playwright/test';

import { myVisit } from '../src/test/booking-fixtures';
import { ownerProperty, place, provider } from '../src/test/browse-fixtures';
import { phone } from '../src/test/fixtures';
import { myRequest } from '../src/test/request-fixtures';
import { apiControl, resetApi, signIn, stubGoogle } from './support';

const mockApi = 'http://localhost:8099';

test.beforeEach(() => resetApi());
test.afterAll(() => resetApi());

function nonceOf(policy: string | undefined): string | undefined {
  return /'nonce-([^']+)'/.exec(policy ?? '')?.[1];
}

test('every page carries the security headers, with a nonce of its own', async ({ request }) => {
  const first = await request.get('/');
  const second = await request.get('/');
  const policy = first.headers()['content-security-policy'];

  expect(policy).toContain("script-src 'self' 'nonce-");
  expect(policy).toContain("'strict-dynamic'");
  expect(policy).toContain("frame-ancestors 'none'");
  expect(policy).not.toContain('unsafe-eval');
  // A local http site: no https-only headers.
  expect(policy).not.toContain('upgrade-insecure-requests');
  expect(first.headers()['strict-transport-security']).toBeUndefined();
  expect(nonceOf(policy)).toBeTruthy();
  expect(nonceOf(second.headers()['content-security-policy'])).not.toBe(nonceOf(policy));

  for (const response of [first, await request.get('/icons/icon-192.png')]) {
    expect(response.headers()).toMatchObject({
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'strict-origin-when-cross-origin',
      'x-frame-options': 'DENY',
      'cross-origin-opener-policy': 'same-origin-allow-popups',
    });
    expect(response.headers()['permissions-policy']).toContain('camera=()');
    expect(response.headers()['x-powered-by']).toBeUndefined();
  }
});

/** Records every content security policy violation of the page, from its first script. */
async function watchViolations(page: Page): Promise<() => Promise<string[]>> {
  await page.addInitScript(() => {
    const seen: string[] = [];

    Object.assign(window, { cspViolations: seen });
    document.addEventListener('securitypolicyviolation', (event) => {
      seen.push(`${event.violatedDirective} ${event.blockedURI} from ${event.sourceFile}:${event.lineNumber}`);
    });
  });

  return () => page.evaluate(() => (window as unknown as { cspViolations: string[] }).cspViolations);
}

test('the pages run under the policy with nothing blocked: public, the map, sign-in and signed-in', async ({
  page,
}) => {
  const violations = await watchViolations(page);
  // The map's style, stood in for: an empty one still starts MapLibre and its worker.
  await page.route('https://tiles.openfreemap.org/**', (route) =>
    route.fulfill({ contentType: 'application/json', body: JSON.stringify({ version: 8, sources: {}, layers: [] }) }),
  );
  await stubGoogle(page, 'new');

  const visit = async (path: string): Promise<void> => {
    await page.goto(path, { waitUntil: 'networkidle' });
    expect(await violations(), path).toEqual([]);
  };

  for (const path of [
    '/',
    '/real-estate',
    `/real-estate/${ownerProperty.id ?? ''}`,
    `/services/${provider.id ?? ''}`,
    `/places/${place.id ?? ''}`,
    '/real-estate?view=map',
    '/sign-in',
    '/privacy',
  ]) {
    await visit(path);
  }

  // Every script the page asked for carries the request's nonce.
  const nonces = await page.evaluate(() =>
    [...document.querySelectorAll('script[src^="/_next/"]')].map((script) => (script as HTMLScriptElement).nonce),
  );

  expect(nonces.length).toBeGreaterThan(0);
  expect(nonces.every((nonce) => nonce !== '')).toBe(true);

  await signIn(page.context());
  await apiControl({ account: { needs_phone: false, phone: phone.confirmed } });

  for (const path of [
    '/me',
    '/notifications',
    '/me/settings/notifications',
    '/requests',
    '/requests/new',
    `/requests/${myRequest.id}`,
    '/bookings',
    `/bookings/${myVisit.id}`,
    '/urgent',
    '/add/property',
    '/add/used',
    '/me/listings',
  ]) {
    await visit(path);
  }
});

test('the map draws under the policy', async ({ page }) => {
  const violations = await watchViolations(page);

  await page.route('https://tiles.openfreemap.org/**', (route) =>
    route.fulfill({ contentType: 'application/json', body: JSON.stringify({ version: 8, sources: {}, layers: [] }) }),
  );
  await page.goto('/real-estate?view=map');

  await expect(page.locator('canvas.maplibregl-canvas')).toBeVisible({ timeout: 15_000 });
  expect(await violations()).toEqual([]);
});

/** What the stand-in's Sentry endpoint received. */
async function sentryEnvelopes(): Promise<string> {
  return ((await (await fetch(`${mockApi}/__sentry`)).json()) as string[]).join('\n');
}

test('a browser error reaches Sentry through the site, with no phone, e-mail or query', async ({ page }) => {
  await page.goto('/search?q=%D8%B3%D8%A8%D8%A7%D9%83');
  await expect(page.locator('html')).toHaveAttribute('data-report-errors', 'on');

  await page.evaluate(() => {
    setTimeout(() => {
      throw new Error('e2e boom for 01012345678 and mona@example.com');
    });
  });

  await expect.poll(sentryEnvelopes, { timeout: 15_000 }).toContain('e2e boom for [phone] and [email]');

  const sent = await sentryEnvelopes();

  expect(sent).toContain('"environment":"e2e"');
  expect(sent).toContain('/search');
  expect(sent).not.toContain('01012345678');
  expect(sent).not.toContain('mona@example.com');
  expect(sent).not.toContain('%D8%B3');
  expect(sent).not.toContain('awez_session');
});

test('a report from another site is not forwarded', async ({ request }) => {
  const answer = await request.post('/api/errors', {
    headers: { origin: 'https://elsewhere.example', 'sec-fetch-site': 'cross-site' },
    data: { kind: 'error', message: 'e2e from elsewhere', path: '/' },
  });

  expect(answer.status()).toBe(204);
  // Give a forwarded report the time it would take, then check nothing came.
  await new Promise((resolve) => setTimeout(resolve, 1000));
  expect(await sentryEnvelopes()).not.toContain('e2e from elsewhere');
});
