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

async function shot(page: Page, name: string, fullPage = true): Promise<void> {
  if (shots === null) {
    return;
  }

  mkdirSync(shots, { recursive: true });
  await page.screenshot({
    path: path.join(shots, `${name}-mock-${page.viewportSize()?.width ?? 0}.png`),
    fullPage,
  });
}

/**
 * The browser's notification permission, answered as told: headless Chromium reports it blocked
 * whatever the context grants, so the question is a stand-in here (the token is the fake one,
 * `AWEZ_PUSH_FAKE`).
 */
async function browserWillAllow(page: Page, answer: 'granted' | 'denied' = 'granted'): Promise<void> {
  await page.addInitScript((given) => {
    let permission: NotificationPermission = 'default';

    Object.defineProperty(window, 'Notification', {
      configurable: true,
      value: {
        get permission() {
          return permission;
        },
        requestPermission: () => {
          permission = given;

          return Promise.resolve(given);
        },
      },
    });
  }, answer);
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
  const bell = page.getByRole('link', { name: /^الإشعارات\s*2\s*جديد$/ });

  await expect(bell).toContainText('2');
  await bell.click();

  await expect(page.getByRole('heading', { level: 1, name: 'الإشعارات' })).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'جديدة' }).getByText(offerArrived.title, { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'قبل كده' }).getByText(reviewReceived.title, { exact: true }),
  ).toBeVisible();
  await expectAccessible(page);
  await shot(page, 'notifications');

  // Opening one marks it read and goes to its screen on this site.
  await page.getByRole('link', { name: new RegExp(bookingConfirmed.title) }).click();
  await expect(page).toHaveURL(`/bookings/${myVisit.id}`);

  await page.goto('/me');
  await expect(page.getByRole('link', { name: /^الإشعارات\s*1\s*جديد$/ })).toBeVisible();

  await page.goto('/notifications');
  await page.getByRole('button', { name: 'علّم الكل كمقروء' }).click();
  await expect(page.getByRole('region', { name: 'جديدة' })).toHaveCount(0);

  await page.goto('/');
  await expect(page.getByRole('link', { name: 'الإشعارات', exact: true })).not.toContainText(/\d/);
});

test('push: turned on for this device from the settings, the token handed to the API', async ({ page }) => {
  await resident(page);
  await browserWillAllow(page);
  await page.goto('/me/settings/notifications');

  await expect(page.getByText('الإشعارات مش شغالة على الجهاز ده.')).toBeVisible();
  await page.getByRole('button', { name: 'فعّل الإشعارات' }).click();
  await expect(page.getByText('الإشعارات شغالة على الجهاز ده.')).toBeVisible();
  await expectAccessible(page);
  await shot(page, 'device-push');
});

test('push: "not now" puts the card away', async ({ page }) => {
  await resident(page);
  await browserWillAllow(page);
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
  await shot(page, 'empty');

  await apiControl({ notifications: { listFails: true } });
  await page.reload();
  await expect(page.getByRole('button', { name: /حاول تاني|جرّب تاني/ })).toBeVisible({ timeout: 15000 });
  await shot(page, 'error');
});

test('on an iPhone, the account screen says how to install the app', async ({ browser }) => {
  const context = await browser.newContext({
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile Safari/604.1',
    viewport: { width: 390, height: 844 },
    baseURL: 'http://localhost:3021',
  });
  const page = await context.newPage();

  await resident(page);
  await page.goto('/me');

  await expect(page.getByRole('heading', { name: 'ثبّت التطبيق' })).toBeVisible();
  await expect(page.getByText(/إضافة إلى الشاشة الرئيسية/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'ثبّت' })).toHaveCount(0);
  await expectAccessible(page);
  // The screen as seen, scrolled to the card: a full-page capture paints the fixed tab bar over it.
  await page.evaluate(() => {
    document.getElementById('install-title')?.scrollIntoView({ block: 'center' });
  });
  await shot(page, 'install-card', false);
  await context.close();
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
  await page.goto('/privacy');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expectAccessible(page);
  await shot(page, 'privacy');
});
