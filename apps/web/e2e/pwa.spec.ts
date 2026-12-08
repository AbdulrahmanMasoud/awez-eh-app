import { mkdirSync } from 'node:fs';
import path from 'node:path';

import { expect, test } from '@playwright/test';

import { myVisit } from '../src/test/booking-fixtures';
import { phone } from '../src/test/fixtures';
import { apiControl, resetApi, signIn } from './support';

test('the manifest carries the Arabic name, the brand colours and the icons', async ({ page, request }) => {
  await page.goto('/');

  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  const manifest = await (await request.get(href ?? '')).json();

  expect(manifest).toMatchObject({
    name: 'عاوز إيه؟',
    lang: 'ar',
    dir: 'rtl',
    display: 'standalone',
    start_url: '/',
    theme_color: '#0B6B37',
    background_color: '#F5F7F4',
  });

  for (const icon of manifest.icons as { src: string; sizes: string }[]) {
    const response = await request.get(icon.src);

    expect(response.status(), icon.src).toBe(200);
    expect(response.headers()['content-type']).toBe('image/png');
  }

  expect((manifest.icons as { purpose: string }[]).map(({ purpose }) => purpose)).toContain('maskable');
});

test('offline: a visited page still opens, an unvisited one gets the offline page, and the banner shows', async ({
  page,
  context,
}) => {
  await page.goto('/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  // The worker takes the page over (clientsClaim) and finishes caching the shell.
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'طوارئ؟ صنايعي في 30 دقيقة' })).toBeVisible();

  await page.waitForLoadState('networkidle');
  await context.setOffline(true);

  await expect(page.getByRole('status').filter({ hasText: 'مفيش اتصال بالإنترنت' })).toBeVisible();

  // When the connection drops, the router of the page being left rewrites its own history
  // entry (a same-document navigation), and in a scripted `goto` that can cancel the load that
  // has just started. A resident's tap goes through that router, so only the test races it:
  // the navigation is asked again until the fallback is what stays on the screen.
  await expect(async () => {
    await page.goto('/some-page-never-opened');
    await expect(page.getByRole('heading', { name: 'مفيش اتصال بالإنترنت' })).toBeVisible({ timeout: 1500 });
    expect(new URL(page.url()).pathname).toBe('/some-page-never-opened');
  }).toPass({ timeout: 15_000 });

  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'عاوز إيه النهارده؟' })).toBeVisible();

  await context.setOffline(false);
});

test('offline: a signed-in list shows its last data with the offline note', async ({ page, context }) => {
  await resetApi();
  await signIn(context);
  await apiControl({ account: { needs_phone: false, phone: phone.confirmed } });

  await page.goto('/bookings');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  // The worker keeps the page; the screen keeps its data (saved a second after it changes).
  await page.reload();
  await expect(page.getByText(myVisit.subject.title).first()).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.localStorage.getItem('awez.cache') !== null)).toBe(true);
  await page.waitForLoadState('networkidle');

  await context.setOffline(true);
  await expect(async () => {
    await page.reload();
    await expect(page.getByText(myVisit.subject.title).first()).toBeVisible({ timeout: 3000 });
  }).toPass({ timeout: 20_000 });
  await expect(page.getByText('مفيش اتصال بالإنترنت').first()).toBeVisible();

  if (process.env.AWEZ_SHOTS === '1') {
    // The report's screenshot of a kept list offline (task 007).
    const shots = path.resolve(import.meta.dirname, '../../../docs/reports/img/007');

    mkdirSync(shots, { recursive: true });
    await page.screenshot({ path: path.join(shots, `offline-list-mock-${page.viewportSize()?.width ?? 0}.png`) });
  }

  await context.setOffline(false);
  await resetApi();
});
