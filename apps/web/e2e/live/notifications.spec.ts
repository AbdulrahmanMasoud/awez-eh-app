import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { type Page, expect, test } from '@playwright/test';

/**
 * Notifications against the real API (BUILD_PLAN W7). Two new accounts confirm their numbers
 * (codes read from the backend's log, never printed); one writes a request, the other replies,
 * and the first sees the count on the bell, the notification on its screen, opens it, and turns
 * push on for its browser (the fake token, `AWEZ_PUSH_FAKE`). Both accounts are deleted.
 * `AWEZ_SHOTS=1` keeps screenshots.
 */
const backend = ['../../../awez-eh', '../../../../../awez-eh']
  .map((folder) => path.resolve(import.meta.dirname, '..', '..', folder))
  .find((folder) => existsSync(path.join(folder, 'storage/logs')));
const backendLog = process.env.AWEZ_PHONE_LOG ?? path.join(backend ?? '', 'storage/logs/phone-verification.log');

const shots =
  process.env.AWEZ_SHOTS === '1' ? path.resolve(import.meta.dirname, '../../../../docs/reports/img/007') : null;

async function shot(page: Page, name: string): Promise<void> {
  if (shots === null) {
    return;
  }

  mkdirSync(shots, { recursive: true });
  await page.waitForLoadState('networkidle', { timeout: 10_000 }).catch(() => undefined);
  await page.screenshot({ path: path.join(shots, `${name}-${page.viewportSize()?.width ?? 0}.png`), fullPage: true });
}

function lastCode(): string {
  const lines = readFileSync(backendLog, 'utf8').trim().split('\n');

  return /code (\d+) for/.exec(lines.at(-1) ?? '')?.[1] ?? '';
}

const randomDigits = (count: number) => Array.from({ length: count }, () => Math.floor(Math.random() * 10)).join('');
const marker = (): string =>
  Array.from({ length: 6 }, () => String.fromCharCode(97 + Math.floor(Math.random() * 26))).join('');

async function newResident(page: Page, email: string): Promise<void> {
  await page.goto('/sign-in?next=/requests');
  await page.getByRole('textbox', { name: 'البريد الإلكتروني' }).fill(email);
  await page.getByRole('button', { name: 'دخول' }).click();
  await expect(page).toHaveURL(/\/welcome/);
  await page.goto('/me/phone');
  await page.getByRole('textbox', { name: 'رقم الموبايل' }).fill(`010${randomDigits(8)}`);

  const before = lastCode();

  await page.getByRole('button', { name: 'ابعت الكود' }).click();
  await expect(page.getByRole('heading', { name: 'اكتب الكود' })).toBeVisible();
  await expect.poll(() => lastCode() !== before && lastCode().length === 6).toBe(true);
  await page.getByRole('textbox', { name: 'كود التأكيد' }).fill(lastCode());
  await page.getByRole('button', { name: 'تأكيد' }).click();
  await expect(page.getByRole('heading', { name: 'رقمك اتأكد' })).toBeVisible();
}

async function deleteAccount(page: Page): Promise<void> {
  await expect(async () => {
    await page.goto('/me');
    await page.getByRole('button', { name: 'حذف الحساب' }).click({ timeout: 5_000 });
    await page.getByRole('dialog').getByRole('button', { name: 'احذف' }).click();
    await expect(page).toHaveURL(/\/$/, { timeout: 5_000 });
  }).toPass({ timeout: 150_000, intervals: [20_000] });
}

test('the real API: a reply to my request is a notification, counted on the bell, opened from its screen', async ({
  page,
  browser,
  viewport,
  isMobile,
  hasTouch,
}, testInfo) => {
  test.setTimeout(360_000);

  const asking = page;
  const replying = await (
    await browser.newContext({
      baseURL: 'http://localhost:3020',
      locale: 'ar-EG',
      timezoneId: 'Africa/Cairo',
      isMobile,
      hasTouch,
      ...(viewport === null ? {} : { viewport }),
    })
  ).newPage();
  const word = marker();
  const text = `عاوز مكتب خشب مستعمل بحالة كويسة ${word}`;

  // Headless Chromium reports notifications blocked: the browser's question is a stand-in here.
  await asking.addInitScript(() => {
    let permission: NotificationPermission = 'default';

    Object.defineProperty(window, 'Notification', {
      configurable: true,
      value: {
        get permission() {
          return permission;
        },
        requestPermission: () => {
          permission = 'granted';

          return Promise.resolve(permission);
        },
      },
    });
  });

  await newResident(asking, `web-notify-${testInfo.project.name}-${word}@example.com`);
  await newResident(replying, `web-notify-reply-${testInfo.project.name}-${word}@example.com`);

  try {
    await asking.goto('/requests/new');
    await asking.getByRole('button', { name: 'مستعمل', exact: true }).click();
    await asking.getByRole('textbox', { name: 'طلبك بالتفصيل' }).fill(text);
    await asking.getByRole('group', { name: 'المنطقة' }).getByRole('button').first().click();
    await asking.getByRole('button', { name: 'انشر طلبي' }).click();
    await expect(asking).toHaveURL(/\/requests\/[0-9a-f-]{36}$/);

    const requestPath = new URL(asking.url()).pathname;

    // The card at the moment it matters: the request waits for replies.
    await expect(asking.getByRole('region', { name: 'تحب نبلغك؟' })).toBeVisible();
    await shot(asking, 'push-card-request');

    await replying.goto(`/requests?tab=open&q=${word}`);
    await replying.getByText(text).click();
    await replying.getByRole('textbox', { name: 'ردك' }).fill('عندي مكتب زان بحالة ممتازة');
    await replying.getByRole('button', { name: 'ابعت الرد' }).click();
    await expect(replying.getByRole('button', { name: 'عدّل ردك' })).toBeVisible();

    // The notification is made by the API's queue: the bell counts it once it is there.
    await expect(async () => {
      await asking.goto('/');
      await expect(asking.getByRole('link', { name: /^الإشعارات\s*1\s*جديد$/ })).toBeVisible({ timeout: 2_000 });
    }).toPass({ timeout: 60_000, intervals: [3_000] });
    await shot(asking, 'home-bell');

    await asking.getByRole('link', { name: /^الإشعارات\s*1\s*جديد$/ }).click();
    await expect(asking.getByRole('heading', { level: 1, name: 'الإشعارات' })).toBeVisible();

    const row = asking.getByRole('region', { name: 'جديدة' }).getByRole('link');

    await expect(row).toHaveAttribute('href', requestPath);
    await shot(asking, 'notifications');
    await row.click();
    await expect(asking).toHaveURL(requestPath);
    await expect(asking.getByText('عندي مكتب زان بحالة ممتازة')).toBeVisible();

    // Read now: no count on the bell, and it is under "earlier".
    await asking.goto('/');
    await expect(asking.getByRole('link', { name: 'الإشعارات', exact: true })).toBeVisible();
    await asking.goto('/notifications');
    await expect(asking.getByRole('region', { name: 'قبل كده' }).getByRole('link')).toHaveAttribute(
      'href',
      requestPath,
    );

    // Push on this browser: the API takes the (fake) token.
    await asking.goto('/me/settings/notifications');
    await asking.getByRole('button', { name: 'فعّل الإشعارات' }).click();
    await expect(asking.getByText('الإشعارات شغالة على الجهاز ده.')).toBeVisible();
    await shot(asking, 'device-push');
  } finally {
    await deleteAccount(asking);
    await deleteAccount(replying);
  }
});
