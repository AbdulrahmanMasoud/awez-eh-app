import { mkdirSync } from 'node:fs';
import path from 'node:path';

import { type Page, expect, test } from '@playwright/test';

import { appConfig } from '../src/config';
import { brokeredProperty, provider } from '../src/test/browse-fixtures';
import { craftsman, myViewing, myVisit, reviewWithoutReply, urgentJob } from '../src/test/booking-fixtures';
import { phone } from '../src/test/fixtures';
import { apiControl, expectAccessible, resetApi, signIn } from './support';

test.beforeEach(() => resetApi());
test.afterAll(() => resetApi());

/**
 * The craftsman's screens exist only against the stand-in API (DECISIONS 77), so their
 * screenshots for the report come from here, named `*-mock`. `AWEZ_SHOTS=1` keeps them.
 */
const shots =
  process.env.AWEZ_SHOTS === '1' ? path.resolve(import.meta.dirname, '../../../docs/reports/img/006') : null;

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

/** A signed-in account with a confirmed number, whose browser gives its place. */
async function resident(page: Page): Promise<void> {
  await signIn(page.context());
  await apiControl({ account: { needs_phone: false, phone: phone.confirmed } });
  await page.context().grantPermissions(['geolocation']);
  await page.context().setGeolocation({ latitude: 30.38, longitude: 30.52 });
}

test('a guest is told what bookings and urgent requests are, and asked to sign in', async ({ page }) => {
  await page.goto('/bookings');

  await expect(page.getByRole('heading', { name: 'سجّل دخولك عشان تشوف حجوزاتك' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'سجّل دخول' })).toHaveAttribute('href', '/sign-in?next=%2Fbookings');
  await expectAccessible(page);

  await page.goto('/urgent');
  await expect(page.getByRole('heading', { name: 'سجّل دخولك عشان تطلب صنايعي' })).toBeVisible();
  await expectAccessible(page);
});

test('the bookings: mine and incoming, a visit cancelled with a reason, a viewing run by the platform', async ({
  page,
}) => {
  await resident(page);
  await page.goto('/bookings');

  await expect(page.getByRole('link', { name: 'حجوزاتي' }).first()).toBeVisible();
  await expect(page.getByText('مع عاوز إيه')).toBeVisible();
  await expect(page.getByText('مستني تقييمك')).toBeVisible();
  await expectAccessible(page);

  await page.getByRole('link', { name: 'الواردة' }).click();
  await expect(page).toHaveURL(/tab=incoming/);
  await expect(page.getByText('مستني تأكيد')).toBeVisible();

  await page.goto(`/bookings/${myViewing.id}`);
  await expect(page.getByRole('heading', { name: 'الطرف التاني' })).toBeVisible();
  await expect(page.locator('a[href^="tel:"], a[href*="wa.me"]')).toHaveCount(0);

  await page.goto(`/bookings/${myVisit.id}`);
  await expect(page.getByRole('heading', { level: 1, name: 'تفاصيل الحجز' })).toBeVisible();
  await expect(page.getByText(craftsman.name, { exact: true })).toBeVisible();
  await expectAccessible(page);

  await page.getByRole('button', { name: 'ألغي الحجز' }).click();
  await page.getByRole('dialog').getByRole('textbox', { name: 'السبب (اختياري)' }).fill('سافرت');
  await expectAccessible(page);
  await page.getByRole('dialog').getByRole('button', { name: 'ألغي' }).click();

  await expect(page.getByText('صاحب الحجز لغاه.')).toBeVisible();
  await expect(page.getByText('السبب: سافرت')).toBeVisible();
});

test('a time is booked from the craftsman page and followed on its page', async ({ page }) => {
  await resident(page);
  await page.goto(`/services/${provider.id}`);

  await page.getByRole('button', { name: 'احجز ميعاد' }).click();

  const sheet = page.getByRole('dialog');
  const day = sheet.getByLabel('اليوم');

  await day.selectOption({ index: 1 });
  await sheet.getByLabel('الساعة').selectOption('15');
  await sheet.getByLabel('محتاج إيه؟ (اختياري)').fill('تسريب في الحوض');
  await sheet.getByRole('button', { name: 'استخدم مكاني' }).click();
  await expect(sheet.getByText('مكانك اتحدد')).toBeVisible();
  await expectAccessible(page);
  await sheet.getByRole('button', { name: 'تأكيد الحجز' }).click();

  await expect(sheet.getByRole('heading', { name: 'الحجز اتبعت' })).toBeVisible();
  await sheet.getByRole('link', { name: 'تابع الحجز' }).click();

  await expect(page.getByText('الحجز اتبعت، ومستني تأكيد الطرف التاني.')).toBeVisible();
  await expect(page.getByText('تسريب في الحوض')).toBeVisible();
});

test('a viewing request on a brokered property leads to its booking', async ({ page }) => {
  await resident(page);
  await page.goto(`/real-estate/${brokeredProperty.id}`);

  await page.getByRole('button', { name: 'احجز معاينة' }).click();

  const sheet = page.getByRole('dialog');

  await sheet.getByLabel('اليوم').selectOption({ index: 1 });
  await sheet.getByLabel('الساعة').selectOption('11');
  await sheet.getByRole('button', { name: 'ابعت الطلب' }).click();

  await expect(sheet.getByRole('link', { name: 'تابع الحجز' })).toHaveAttribute('href', /^\/bookings\/019ae000-/);
});

test('an urgent request: written, offered on while it waits, and the chosen craftsman booked', async ({ page }) => {
  await resident(page);
  await page.goto('/urgent');

  await expect(page.getByText('اختار الصنعة واكتب المشكلة', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'سباك', exact: true }).click();
  await page.getByRole('textbox', { name: 'إيه المشكلة؟' }).fill('الحوض بيسرّب مية');
  await page.getByRole('button', { name: 'استخدم مكاني' }).click();
  await expect(page.getByText('المكان متحدد')).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'ابعت لأقرب الصنايعية' }).click();

  await expect(page).toHaveURL(/\/urgent\/01a21316-/);
  await expect(page.getByRole('heading', { name: 'بندوّر…' })).toBeVisible();
  await expectAccessible(page);

  // The page asks again every few seconds; the stand-in has an offer on the second read.
  await expect(page.getByRole('heading', { name: 'العروض وصلت' })).toBeVisible({ timeout: 10_000 });
  await expectAccessible(page);
  await shot(page, 'urgent-offers');
  await page.getByRole('button', { name: 'اختاره' }).click();

  await expect(page).toHaveURL(/\/bookings\/01a21316-/);
  await expect(page.getByText('الحجز اتأكد. هنفكّرك قبل الميعاد.')).toBeVisible();
});

test("craftsman mode: available with the browser's place, an offer on a job, and a reply to a review", async ({
  page,
}) => {
  await resident(page);
  await apiControl({ publishedProvider: true });
  await page.goto('/me/provider');

  await page.getByRole('link', { name: 'وضع الصنايعي' }).click();
  await expect(page).toHaveURL(/\/me\/provider\/urgent$/);
  await expect(page.getByRole('heading', { name: 'انت مش متاح' })).toBeVisible();
  await page.getByRole('switch', { name: 'متاح للطوارئ' }).click();
  await expect(page.getByRole('heading', { name: 'انت متاح دلوقتي' })).toBeVisible();
  await expectAccessible(page);

  const job = page.getByRole('article').filter({ hasText: urgentJob.note });

  await job.getByRole('textbox', { name: 'هتوصل خلال كام دقيقة؟' }).fill('20');
  await job.getByRole('button', { name: 'قدّم عرض' }).click();
  await expect(job.getByText('عرضك: 20 دقيقة')).toBeVisible();
  await shot(page, 'provider-urgent');

  await page.goto('/me/provider/reviews');

  const review = page.getByRole('article').filter({ hasText: reviewWithoutReply.comment });

  await review.getByRole('button', { name: 'رد' }).click();
  await review.getByRole('textbox', { name: 'ردّك' }).fill('شكرًا يا فندم');
  await expectAccessible(page);
  await review.getByRole('button', { name: 'ابعت الرد' }).click();
  await expect(review.getByText('شكرًا يا فندم')).toBeVisible();
  await shot(page, 'provider-reviews');
});

test('the bookings in English, left to right', async ({ page }) => {
  await resident(page);
  await page.context().addCookies([{ name: appConfig.localeCookie, value: 'en', url: 'http://localhost:3021' }]);
  await page.goto(`/bookings/${myVisit.id}`);

  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(page.getByRole('heading', { level: 1, name: 'Booking details' })).toBeVisible();
  await expectAccessible(page);
  await shot(page, 'booking-en');
});
