import { mkdirSync } from 'node:fs';
import path from 'node:path';

import { type Page, expect, test } from '@playwright/test';

import { myVisit } from '../src/test/booking-fixtures';
import { phone } from '../src/test/fixtures';
import { bookingConfirmed, offerArrived, reviewReceived } from '../src/test/notification-fixtures';
import { apiControl, expectAccessible, resetApi, signIn } from './support';

test.beforeEach(() => resetApi());
test.afterAll(() => resetApi());

/** `AWEZ_SHOTS=1` keeps the report's screenshots of these screens (the stand-in's data). */
const shots =
  process.env.AWEZ_SHOTS === '1' ? path.resolve(import.meta.dirname, '../../../docs/reports/img/007') : null;

async function shot(page: Page, name: string): Promise<void> {
  if (shots === null) {
    return;
  }

  mkdirSync(shots, { recursive: true });
  await page.screenshot({
    path: path.join(shots, `${name}-mock-${page.viewportSize()?.width ?? 0}.png`),
    fullPage: true,
  });
}

async function resident(page: Page): Promise<void> {
  await signIn(page.context());
  await apiControl({ account: { needs_phone: false, phone: phone.confirmed } });
}

test('a guest’s bell leads to sign in and back', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'الإشعارات', exact: true }).click();

  await expect(page).toHaveURL(/\/sign-in\?next=%2Fnotifications/);
});

test('the notifications: the count on the bells, new and earlier, opening one, marking all read', async ({ page }) => {
  await resident(page);
  await page.goto('/');

  // Two unread, said on the bell and shown on it.
  const bell = page.getByRole('link', { name: 'الإشعارات، اتنين جداد' });

  await expect(bell).toHaveText('2');
  await bell.click();

  await expect(page.getByRole('heading', { level: 1, name: 'الإشعارات' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'جديدة' }).getByText(offerArrived.title)).toBeVisible();
  await expect(page.getByRole('region', { name: 'قبل كده' }).getByText(reviewReceived.title)).toBeVisible();
  await expectAccessible(page);
  await shot(page, 'notifications');

  // Opening one marks it read and goes to its screen on this site.
  await page.getByRole('link', { name: new RegExp(bookingConfirmed.title) }).click();
  await expect(page).toHaveURL(`/bookings/${myVisit.id}`);

  await page.goto('/me');
  await expect(page.getByRole('link', { name: 'الإشعارات، واحد جديد' })).toBeVisible();

  await page.goto('/notifications');
  await page.getByRole('button', { name: 'علّم الكل كمقروء' }).click();
  await expect(page.getByRole('region', { name: 'جديدة' })).toHaveCount(0);

  await page.goto('/');
  await expect(page.getByRole('link', { name: 'الإشعارات', exact: true })).toHaveText('');
});

test('push: turned on for this device from the settings, the token handed to the API', async ({ page }) => {
  await resident(page);
  await page.context().grantPermissions(['notifications']);
  await page.goto('/me/settings/notifications');

  await expect(page.getByText('الإشعارات مش شغالة على الجهاز ده.')).toBeVisible();
  await page.getByRole('button', { name: 'فعّل الإشعارات' }).click();
  await expect(page.getByText('الإشعارات شغالة على الجهاز ده.')).toBeVisible();
  await expectAccessible(page);
  await shot(page, 'device-push');
});

test('push: "not now" puts the card away', async ({ page }) => {
  await resident(page);
  await page.goto('/notifications');

  const card = page.getByRole('region', { name: 'تحب نبلغك؟' });

  await expect(card).toBeVisible();
  await shot(page, 'push-card');
  await card.getByRole('button', { name: 'مش دلوقتي' }).click();
  await expect(card).toHaveCount(0);

  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'الإشعارات' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'تحب نبلغك؟' })).toHaveCount(0);
});

test('nothing yet, and the API’s error', async ({ page }) => {
  await resident(page);
  await apiControl({ notifications: { none: true } });
  await page.goto('/notifications');

  await expect(page.getByRole('heading', { name: 'مفيش إشعارات لسه' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'إعدادات الإشعارات' })).toHaveAttribute(
    'href',
    '/me/settings/notifications',
  );
  await expectAccessible(page);

  await apiControl({ notifications: { listFails: true } });
  await page.reload();
  await expect(page.getByRole('button', { name: /حاول تاني|جرّب تاني/ })).toBeVisible({ timeout: 15000 });
});

test('in English, left to right', async ({ page }) => {
  await resident(page);
  await page.context().addCookies([{ name: 'awez_locale', value: 'en', url: 'http://localhost:3021' }]);
  await page.goto('/notifications');

  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(page.getByRole('region', { name: 'New' })).toBeVisible();
  await shot(page, 'notifications-en');
});

test('the sitemap and robots name the public pages, and old addresses move to the site’s', async ({
  page,
  request,
}) => {
  const sitemap = await (await request.get('/sitemap.xml')).text();

  expect(sitemap).toContain('<loc>http://localhost:3020/about</loc>');
  expect(sitemap).toMatch(/\/real-estate\/[0-9a-f-]{36}<\/loc>/);

  const robots = await (await request.get('/robots.txt')).text();

  expect(robots).toContain('Disallow: /me');
  expect(robots).toContain('Sitemap:');

  const moved = await request.get(`/bookings/${myVisit.id}`.replace('/bookings', '/p'), { maxRedirects: 0 });

  expect(moved.status()).toBe(308);
  expect(moved.headers().location).toBe(`/real-estate/${myVisit.id}`);

  await page.goto('/terms');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expectAccessible(page);
});
