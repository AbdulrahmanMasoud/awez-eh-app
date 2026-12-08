import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { type Page, expect, test } from '@playwright/test';

/**
 * Bookings against the real API, the resident's side (DECISIONS 77): a new account confirms its
 * number (the code read from the backend's log, never printed), books a time with a demo
 * craftsman, moves it with a reason and cancels it; asks a viewing of a brokered property, whose
 * other side is the platform; asks for an urgent craftsman and cancels while it looks. The
 * account is deleted, which cancels what is left. `AWEZ_SHOTS=1` keeps screenshots.
 */
const backend = ['../../../awez-eh', '../../../../../awez-eh']
  .map((folder) => path.resolve(import.meta.dirname, '..', '..', folder))
  .find((folder) => existsSync(path.join(folder, 'storage/logs')));
const backendLog = process.env.AWEZ_PHONE_LOG ?? path.join(backend ?? '', 'storage/logs/phone-verification.log');
const api = 'http://localhost:8020/api/v1';

const shots =
  process.env.AWEZ_SHOTS === '1' ? path.resolve(import.meta.dirname, '../../../../docs/reports/img/006') : null;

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
  await page.goto('/sign-in?next=/bookings');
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

/** The first published item of a public list, read from the API as anyone would. */
async function firstOf(page: Page, list: string): Promise<{ id: string; title: string }> {
  const answer = (await (await page.request.get(`${api}/${list}`)).json()) as {
    data: { id: string; title?: string; display_name?: string }[];
  };
  const first = answer.data[0];

  expect(first).toBeDefined();

  return { id: first?.id ?? '', title: first?.title ?? first?.display_name ?? '' };
}

test('the real API: a visit booked, moved and cancelled; a brokered viewing; an urgent request cancelled', async ({
  page,
  context,
}, testInfo) => {
  test.setTimeout(480_000);

  const problems: string[] = [];

  page.on('console', (message) => {
    if (
      message.type() === 'error' &&
      !/_next\/hmr|401 \(Unauthorized\)|422 \(Unprocessable|404 \(Not Found|409 \(Conflict|429 \(Too Many Requests/.test(
        message.text(),
      )
    ) {
      problems.push(message.text());
    }
  });
  page.on('pageerror', (error) => problems.push(error.message));
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 30.3705, longitude: 30.5085 });

  const word = marker();

  await newResident(page, `web-booking-${testInfo.project.name}-${word}@example.com`);

  await page.goto('/bookings');
  await expect(page.getByText('مفيش حجوزات لسه', { exact: false })).toBeVisible();
  await shot(page, 'bookings-empty');

  // A time with a demo craftsman, from the public page.
  const craftsman = await firstOf(page, 'providers?per_page=1');

  await page.goto(`/services/${craftsman.id}`);
  await page.getByRole('button', { name: 'احجز ميعاد' }).click();

  const sheet = page.getByRole('dialog');

  await sheet.getByLabel('اليوم').selectOption({ index: 2 });
  await sheet.getByLabel('الساعة').selectOption('12');
  await sheet.getByLabel('محتاج إيه؟ (اختياري)').fill(`محتاج أعرف المواعيد المتاحة ${word}`);
  await sheet.getByRole('button', { name: 'تأكيد الحجز' }).click();
  await expect(sheet.getByText('اكتب العنوان أو استخدم مكانك.')).toBeVisible();
  await shot(page, 'visit-sheet-refused');
  await sheet.getByLabel('العنوان بالتفصيل').fill('عمارة 12، الدور التالت، شقة 5');
  await sheet.getByRole('button', { name: 'تأكيد الحجز' }).click();
  await expect(sheet.getByRole('heading', { name: 'الحجز اتبعت' })).toBeVisible();
  await shot(page, 'visit-sent');
  await sheet.getByRole('link', { name: 'تابع الحجز' }).click();

  await expect(page).toHaveURL(/\/bookings\/[0-9a-f-]{36}$/);
  await expect(page.getByText('الحجز اتبعت، ومستني تأكيد الطرف التاني.')).toBeVisible();
  await expect(page.getByText(craftsman.title).first()).toBeVisible();
  await shot(page, 'booking-requested');

  // Moved to another day, with the reason the API asks for.
  await page.getByRole('button', { name: 'غيّر الميعاد' }).click();

  const moving = page.getByRole('dialog');

  await moving.getByLabel('اليوم').selectOption({ index: 3 });
  await moving.getByLabel('الساعة').selectOption('16');
  await moving.getByRole('textbox', { name: 'السبب' }).fill('عندي مشوار الصبح');
  await shot(page, 'reschedule-sheet');
  await moving.getByRole('button', { name: 'غيّر الميعاد' }).click();
  await expect(page.getByText(/الميعاد اتغيّر من/)).toBeVisible();
  await expect(page.getByText('السبب: عندي مشوار الصبح')).toBeVisible();
  await shot(page, 'booking-rescheduled');

  // Cancelled, with a reason for the craftsman.
  await page.getByRole('button', { name: 'ألغي الحجز' }).click();
  await page.getByRole('dialog').getByRole('textbox', { name: 'السبب (اختياري)' }).fill('اتصلحت خلاص');
  await shot(page, 'cancel-dialog');
  await page.getByRole('dialog').getByRole('button', { name: 'ألغي' }).click();
  await expect(page.getByText('صاحب الحجز لغاه.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'ألغي الحجز' })).toHaveCount(0);
  await shot(page, 'booking-cancelled');

  // A viewing of a brokered property: the platform is the other side, nobody's number.
  const property = await firstOf(page, 'properties?brokered=1&per_page=1');

  await page.goto(`/real-estate/${property.id}`);
  await page.getByRole('button', { name: 'احجز معاينة' }).click();
  await page.getByRole('dialog').getByLabel('اليوم').selectOption({ index: 1 });
  await page.getByRole('dialog').getByLabel('الساعة').selectOption('11');
  await page.getByRole('dialog').getByRole('button', { name: 'ابعت الطلب' }).click();
  await page.getByRole('dialog').getByRole('link', { name: 'تابع الحجز' }).click();
  await expect(page.getByRole('heading', { name: 'الطرف التاني' })).toBeVisible();
  await expect(page.getByText('عاوز إيه', { exact: true }).last()).toBeVisible();
  await expect(page.locator('a[href^="tel:"], a[href*="wa.me"]')).toHaveCount(0);
  await shot(page, 'viewing-booking');

  await page.goto('/bookings');
  await expect(page.getByText('مع عاوز إيه')).toBeVisible();
  await shot(page, 'bookings-list');

  // An urgent request: sent to the nearest craftsmen, then cancelled while it looks.
  await page.goto('/urgent');
  await shot(page, 'urgent-form');
  await page.getByRole('group', { name: 'محتاج مين؟' }).getByRole('button').first().click();
  await page.getByRole('textbox', { name: 'إيه المشكلة؟' }).fill(`الحوض بيسرّب مية ${word}`);
  await page.getByRole('button', { name: 'استخدم مكاني' }).click();
  await expect(page.getByText('المكان متحدد')).toBeVisible();
  await page.getByRole('button', { name: 'ابعت لأقرب الصنايعية' }).click();
  await expect(page).toHaveURL(/\/urgent\/[0-9a-f-]{36}$/);
  await expect(page.getByRole('heading', { name: /بندوّر…|العروض وصلت|محدش ردّ المرة دي/ })).toBeVisible();
  await shot(page, 'urgent-waiting');

  if (await page.getByRole('button', { name: 'ألغي الطلب' }).isVisible()) {
    await page.getByRole('button', { name: 'ألغي الطلب' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'ألغي' }).click();
    await expect(page.getByRole('heading', { name: 'الطلب اتلغى' })).toBeVisible();
    await shot(page, 'urgent-cancelled');
  }

  await deleteAccount(page);
  expect(problems).toEqual([]);
});
