import path from 'node:path';

import { type Page, expect, test } from '@playwright/test';

import { appConfig } from '../src/config';
import { phone } from '../src/test/fixtures';
import { knownToken } from '../src/test/handlers';
import { apiControl, expectAccessible, resetApi, signIn, stubGoogle } from './support';

// A page under the service worker asks for Google's script through it, past the stand-in
// below. These flows are not about the worker (pwa.spec.ts is), so it stays out of them.
test.use({ serviceWorkers: 'block' });

test.beforeEach(() => resetApi());
test.afterAll(() => resetApi());

const alert = (page: Page, text: string) => page.getByRole('alert').filter({ hasText: text });

test('a new resident signs in with Google, passes the onboarding and confirms a phone', async ({ page, context }) => {
  await stubGoogle(page, 'new-google-id-token');

  const bodies: string[] = [];
  const outside: string[] = [];

  page.on('response', async (response) => {
    if (new URL(response.url()).pathname.startsWith('/api/')) {
      bodies.push(await response.text().catch(() => ''));
    }
  });
  page.on('request', (request) => {
    const { origin } = new URL(request.url());

    if (origin !== 'http://localhost:3021') {
      outside.push(request.url());
    }
  });

  await page.goto('/sign-in?next=/me/profile');
  await expect(page.getByRole('heading', { name: 'ادخل بحسابك' })).toBeVisible();
  await expect(page.getByRole('navigation')).toHaveCount(0);
  await expectAccessible(page);

  // No local form in a production build: Google (and the number, as the API turns it on) is the way in.
  await expect(page.getByRole('textbox', { name: 'البريد الإلكتروني' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Sign in with Google' }).click();

  await expect(page).toHaveURL(/\/welcome\?next=%2Fme%2Fprofile$/);
  await expect(page.getByRole('heading', { name: 'كل اللي محتاجه في مدينتك' })).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'تخطي' }).click();

  await page.getByRole('button', { name: 'الحي الثاني' }).click();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'يلا نبدأ' }).click();

  await expect(page).toHaveURL(/\/me\/phone\?next=%2Fme%2Fprofile$/);
  await expectAccessible(page);
  await page.getByRole('textbox', { name: 'رقم الموبايل' }).fill('٠١٠ ١٢٣٤ ٥٦٧٨');
  await page.getByRole('button', { name: 'ابعت الكود' }).click();

  await expect(page.getByRole('heading', { name: 'اكتب الكود' })).toBeVisible();
  await page.getByRole('textbox', { name: 'كود التأكيد' }).fill('111111');
  await page.getByRole('button', { name: 'تأكيد' }).click();
  await expect(alert(page, 'كود التأكيد غير صحيح. فاضل 4 محاولات')).toBeVisible();
  await expectAccessible(page);

  await page.getByRole('textbox', { name: 'كود التأكيد' }).fill(phone.code);
  await page.getByRole('button', { name: 'تأكيد' }).click();
  await expect(page.getByRole('heading', { name: 'رقمك اتأكد' })).toBeVisible();
  await page.getByRole('link', { name: 'كمّل' }).click();

  // Back to where the resident was going, with the district chosen on the way.
  await expect(page).toHaveURL(/\/me\/profile$/);
  await expect(page.getByRole('button', { name: 'الحي الثاني' })).toHaveAttribute('aria-pressed', 'true');

  // The only outside address asked was Google's script, and the token is nowhere a script reads.
  expect(outside.every((url) => url.startsWith('https://accounts.google.com/gsi/client'))).toBe(true);

  const readable = await page.evaluate(
    () => `${document.cookie} ${JSON.stringify(localStorage)} ${JSON.stringify(sessionStorage)}`,
  );

  expect(readable).not.toContain(knownToken);
  expect(bodies.join('\n')).not.toContain(knownToken);
  expect((await context.cookies()).find(({ name }) => name === appConfig.sessionCookie)).toMatchObject({
    httpOnly: true,
    sameSite: 'Lax',
  });
});

test('Google refusing the token says so and starts no session', async ({ page, context }) => {
  await stubGoogle(page, 'invalid-google-id-token');
  await page.goto('/sign-in');
  await page.getByRole('button', { name: 'Sign in with Google' }).click();

  await expect(alert(page, 'تعذّر التحقق من تسجيل الدخول. حاول مرة أخرى.')).toBeVisible();
  expect((await context.cookies()).some(({ name }) => name === appConfig.sessionCookie)).toBe(false);
});

test('a blocked Google script says so and can be tried again', async ({ page }) => {
  await page.route('https://accounts.google.com/gsi/client', (route) => route.abort());
  await page.goto('/sign-in');

  await expect(alert(page, 'مقدرناش نفتح تسجيل جوجل')).toBeVisible();
  await expectAccessible(page);

  await page.unroute('https://accounts.google.com/gsi/client');
  await stubGoogle(page, 'google-id-token');
  await page.getByRole('button', { name: 'حاول تاني' }).click();

  await expect(page.getByRole('button', { name: 'Sign in with Google' })).toBeVisible();
});

test('`next` only ever leads to a page of this site', async ({ page, context }) => {
  await signIn(context);

  for (const next of ['https://evil.example', '//evil.example', '/\\evil.example', '/api/auth/sign-out']) {
    await page.goto(`/sign-in?next=${encodeURIComponent(next)}`);
    await expect(page, next).toHaveURL(/localhost:3021\/me$/);
  }

  await page.goto('/sign-in?next=/me/settings/notifications');
  await expect(page).toHaveURL(/\/me\/settings\/notifications$/);
});

test('the phone is confirmed on WhatsApp when the API says so', async ({ page, context }) => {
  await apiControl({ world: { phoneMethod: 'whatsapp' } });
  await signIn(context);
  await page.goto('/me/phone');

  await expect(page.getByText('هتبعت لنا رسالة جاهزة على واتساب ونأكد رقمك.')).toBeVisible();
  await page.getByRole('textbox', { name: 'رقم الموبايل' }).fill('01012345678');
  await page.getByRole('button', { name: 'كمّل على واتساب' }).click();

  const link = page.getByRole('link', { name: 'افتح واتساب' });

  await expect(link).toHaveAttribute('href', /^https:\/\/wa\.me\/201000000001\?text=/);
  await expect(link).toHaveAttribute('target', '_blank');
  await expect(page.getByText('مستنيين رسالتك…')).toBeVisible();
  await expectAccessible(page);

  // The resident pressed send in WhatsApp: the API confirms, and the screen notices by itself.
  await apiControl({ whatsappArrived: true });
  await expect(page.getByRole('heading', { name: 'رقمك اتأكد' })).toBeVisible({ timeout: 10_000 });
  await expect(page.getByText('010 1234 5678')).toHaveAttribute('dir', 'ltr');
});

test('a number another account holds is refused with the API’s words', async ({ page, context }) => {
  await signIn(context);
  await page.goto('/me/phone');
  await page.getByRole('textbox', { name: 'رقم الموبايل' }).fill('0482601234');
  await page.getByRole('button', { name: 'ابعت الكود' }).click();
  await expect(alert(page, 'اكتب رقم موبايل مصري صحيح')).toBeVisible();

  await page.getByRole('textbox', { name: 'رقم الموبايل' }).fill(phone.taken);
  await page.getByRole('button', { name: 'ابعت الكود' }).click();
  await expect(alert(page, 'هذا الرقم مؤكَّد على حساب آخر.')).toBeVisible();

  await expect(page.getByRole('link', { name: 'بعدين' })).toHaveAttribute('href', '/me');
});

test('the profile: name, district and picture, with the API’s errors on their fields', async ({ page, context }) => {
  await signIn(context);
  await page.goto('/me/profile');

  const name = page.getByRole('textbox', { name: 'الاسم' });

  await expect(name).toHaveValue('منى السيد');
  await expectAccessible(page);

  await name.fill('ممنوع');
  await page.getByRole('button', { name: 'احفظ' }).click();
  await expect(alert(page, 'الاسم ده مش مسموح.')).toBeVisible();
  await expect(name).toHaveAttribute('aria-invalid', 'true');

  await name.fill('منى أحمد');
  await page.getByRole('button', { name: 'المنطقة السابعة' }).click();
  await page.getByRole('button', { name: 'احفظ' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'اتحفظ' })).toBeVisible();

  // The picture goes through the proxy as multipart, the way every photo will.
  await page
    .getByLabel('غيّر الصورة', { exact: true })
    .and(page.locator('input'))
    .setInputFiles(path.resolve(import.meta.dirname, '../public/icons/icon-192.png'));
  await expect(page.getByRole('img', { name: 'صورة منى أحمد' })).toBeVisible();
  await expectAccessible(page);

  await page.getByRole('button', { name: 'شيل الصورة' }).click();
  await expect(page.getByRole('img', { name: 'صورة منى أحمد' })).toHaveCount(0);

  // What was saved is what the account screen shows.
  await page.goto('/me');
  await expect(page.getByText('منى أحمد')).toBeVisible();
});

test('notification settings are sent at once and kept', async ({ page, context }) => {
  await signIn(context);
  await page.goto('/me/settings/notifications');

  const reviews = page.getByRole('switch', { name: 'التقييمات' });

  await expect(reviews).not.toBeChecked();
  await expect(page.getByRole('switch')).toHaveCount(5);
  await expectAccessible(page);

  // The switch itself is hidden behind its drawn track: the keyboard reaches it, a click lands on its label.
  await reviews.focus();
  await page.keyboard.press('Space');
  await expect(reviews).toBeChecked();

  await page.reload();
  await expect(page.getByRole('switch', { name: 'التقييمات' })).toBeChecked();

  await page.getByText('الحجوزات').click();
  await expect(page.getByRole('switch', { name: 'الحجوزات' })).not.toBeChecked();
});

test('a signed-in screen sends a guest to sign in and brings them back', async ({ page, context }) => {
  await stubGoogle(page, 'google-id-token');
  await apiControl({ account: { needs_phone: false, phone: phone.confirmed } });

  for (const screen of ['/me/profile', '/me/phone', '/me/settings/notifications']) {
    await page.goto(screen);
    await expect(page, screen).toHaveURL(new RegExp(`/sign-in\\?next=${encodeURIComponent(screen)}$`));
  }

  await page.getByRole('button', { name: 'Sign in with Google' }).click();
  await expect(page).toHaveURL(/\/me\/settings\/notifications$/);
  await expect(page.getByRole('switch')).toHaveCount(5);

  // A session the API no longer accepts is dropped, and the resident lands on sign-in again.
  await context.clearCookies();
  await context.addCookies([
    { name: appConfig.sessionCookie, value: 'stale-token', url: 'http://localhost:3021', httpOnly: true },
  ]);
  await page.goto('/me/profile');
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fme%2Fprofile$/);
  expect((await context.cookies()).some(({ name }) => name === appConfig.sessionCookie)).toBe(false);
});

test('deleting the account asks first, then clears the session', async ({ page, context }) => {
  await signIn(context);
  await page.goto('/me');
  await page.getByRole('button', { name: 'حذف الحساب' }).click();

  const dialog = page.getByRole('dialog', { name: 'حذف الحساب؟' });

  await expect(dialog).toContainText('الحجوزات والتقييمات هتفضل باسم "حساب محذوف"');
  await expectAccessible(page);

  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  expect((await context.cookies()).some(({ name }) => name === appConfig.sessionCookie)).toBe(true);

  await page.getByRole('button', { name: 'حذف الحساب' }).click();
  await dialog.getByRole('button', { name: 'احذف' }).click();

  await expect(page).toHaveURL(/localhost:3021\/$/);
  expect((await context.cookies()).some(({ name }) => name === appConfig.sessionCookie)).toBe(false);

  await page.goto('/me');
  await expect(page.getByRole('heading', { name: 'سجّل دخولك' })).toBeVisible();
});

test('a long name and email stay inside a phone screen, so the delete sheet does too', async ({ page, context }) => {
  await signIn(context);
  await apiControl({
    account: {
      name: 'resident-with-a-very-long-unbroken-name',
      email: 'resident-with-a-very-long-address@example.com',
    },
  });
  await page.goto('/me');

  const width = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

  expect(await width()).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'حذف الحساب' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'احذف' }).click({ timeout: 5000 });
  await expect(page).toHaveURL(/localhost:3021\/$/);
});

test('the API refusing to delete keeps the account', async ({ page, context }) => {
  await apiControl({ account: { name: 'مدير النظام' } });
  await signIn(context);
  await page.goto('/me');
  await page.getByRole('button', { name: 'حذف الحساب' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'احذف' }).click();

  await expect(alert(page, 'لازم يفضل مدير نظام واحد على الأقل.')).toBeVisible();
  expect((await context.cookies()).some(({ name }) => name === appConfig.sessionCookie)).toBe(true);
});

test('in English the account screens read left-to-right', async ({ page, context }) => {
  await signIn(context);
  await context.addCookies([{ name: appConfig.localeCookie, value: 'en', url: 'http://localhost:3021' }]);

  await page.goto('/me');
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(page.getByRole('link', { name: 'Confirm number' })).toBeVisible();
  await expectAccessible(page);

  await page.goto('/me/phone');
  await expect(page.getByRole('heading', { name: 'Enter your mobile number' })).toBeVisible();
  await expectAccessible(page);

  await page.goto('/me/profile');
  await expect(page.getByRole('button', { name: 'Second District' })).toBeVisible();

  await page.goto('/me/settings/notifications');
  await expect(page.getByRole('switch', { name: 'Bookings' })).toBeChecked();
  await expectAccessible(page);
});
