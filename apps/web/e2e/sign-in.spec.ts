import { mkdirSync } from 'node:fs';
import path from 'node:path';

import { type Page, expect, test } from '@playwright/test';

import { appConfig } from '../src/config';
import { phone } from '../src/test/fixtures';
import { knownToken } from '../src/test/handlers';
import { apiControl, expectAccessible, resetApi, signIn, stubGoogle } from './support';

// The launch switches (BUILD_PLAN W9): the sign-in screen shows the ways in `app/config` turns
// on, and asks for no notification permission while the API sends nothing to phones.

test.use({ serviceWorkers: 'block' });

test.beforeEach(() => resetApi());
test.afterAll(() => resetApi());

/** `AWEZ_SHOTS=1` keeps the report's screenshots of these screens (the stand-in's data). */
const shots =
  process.env.AWEZ_SHOTS === '1' ? path.resolve(import.meta.dirname, '../../../docs/reports/img/009') : null;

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

const alert = (page: Page, text: string) => page.getByRole('alert').filter({ hasText: text });

/** The minimum production: the phone with the static code, no Google, no push. */
const minimum = { signIn: { google: false, apple: false, phone: true }, push: false };

test('the minimum: a number and the static code sign in, and the token stays in its cookie', async ({
  page,
  context,
}) => {
  await apiControl({ world: minimum, account: { needs_phone: false } });

  const bodies: string[] = [];
  const outside: string[] = [];

  page.on('response', async (response) => {
    if (new URL(response.url()).pathname.startsWith('/api/')) {
      bodies.push(await response.text().catch(() => ''));
    }
  });
  page.on('request', (request) => {
    if (new URL(request.url()).origin !== 'http://localhost:3021') {
      outside.push(request.url());
    }
  });

  await page.goto('/sign-in?next=/me');
  await expect(page.getByText('ادخل برقم موبايلك، من غير كلمة سر.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'ادخل برقم موبايلك' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sign in with Google' })).toHaveCount(0);
  await expectAccessible(page);
  await shot(page, 'sign-in-phone');

  await page.getByRole('textbox', { name: 'رقم الموبايل' }).fill('01012345678');
  await page.getByRole('button', { name: 'ابعت الكود' }).click();
  await expect(page.getByRole('heading', { name: 'اكتب الكود' })).toBeVisible();
  await expectAccessible(page);
  await shot(page, 'sign-in-code');

  await page.getByRole('textbox', { name: 'كود التأكيد' }).fill('111111');
  await page.getByRole('button', { name: 'تأكيد' }).click();
  await expect(alert(page, 'كود التأكيد غير صحيح. فاضل 4 محاولات')).toBeVisible();

  await page.getByRole('textbox', { name: 'كود التأكيد' }).fill(phone.code);
  await page.getByRole('button', { name: 'تأكيد' }).click();
  await expect(page).toHaveURL(/\/me$/);
  await expect(page.getByText('منى السيد')).toBeVisible();

  // Google's script was never asked for, and the token is nowhere a script reads.
  expect(outside).toEqual([]);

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

test('a number the static code does not let in is refused, with no session', async ({ page, context }) => {
  await apiControl({ world: minimum });
  await page.goto('/sign-in');

  await page.getByRole('textbox', { name: 'رقم الموبايل' }).fill(phone.notAllowed);
  await page.getByRole('button', { name: 'ابعت الكود' }).click();

  await expect(alert(page, 'هذا الرقم غير مسموح له بالدخول الآن.')).toBeVisible();
  await expectAccessible(page);
  await shot(page, 'sign-in-refused');
  expect((await context.cookies()).some(({ name }) => name === appConfig.sessionCookie)).toBe(false);
});

test('on WhatsApp: the ready message, then signed in once it arrives', async ({ page }) => {
  await apiControl({ world: { ...minimum, phoneMethod: 'whatsapp' }, account: { needs_phone: false } });
  await page.goto('/sign-in?next=/me');

  await expect(page.getByText('هتبعت لنا رسالة جاهزة على واتساب وندخّلك على طول.')).toBeVisible();
  await page.getByRole('textbox', { name: 'رقم الموبايل' }).fill('01012345678');
  await page.getByRole('button', { name: 'كمّل على واتساب' }).click();

  await expect(page.getByRole('link', { name: 'افتح واتساب' })).toHaveAttribute(
    'href',
    'https://wa.me/201000000001?text=483920',
  );
  await expect(page.getByRole('status').filter({ hasText: 'مستنيين رسالتك…' })).toBeVisible();
  await expectAccessible(page);

  await apiControl({ world: { signInAnswered: true } });
  await expect(page).toHaveURL(/\/me$/, { timeout: 10_000 });
});

test('both ways when both are on, the number first', async ({ page }) => {
  await stubGoogle(page, 'google-id-token');
  await page.goto('/sign-in');

  await expect(page.getByText('ادخل برقم موبايلك أو بحساب جوجل.')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'رقم الموبايل' })).toBeVisible();
  await expect(page.getByText('أو', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sign in with Google' })).toBeVisible();
});

test('every way off: says so', async ({ page }) => {
  await apiControl({ world: { signIn: { google: false, apple: false, phone: false } } });
  await page.goto('/sign-in');

  await expect(alert(page, 'تسجيل الدخول لسه مش متفعّل هنا.')).toBeVisible();
  await expect(page.getByRole('textbox')).toHaveCount(0);
});

test('no notification card nor device row while the API sends nothing to phones', async ({ page }) => {
  await apiControl({ world: { push: false }, account: { needs_phone: false, phone: phone.confirmed } });
  await signIn(page.context());
  await page.addInitScript(() => {
    Object.defineProperty(window, 'Notification', {
      configurable: true,
      value: {
        permission: 'default',
        requestPermission: () => {
          (window as unknown as { asked: boolean }).asked = true;

          return Promise.resolve('granted');
        },
      },
    });
  });

  await page.goto('/notifications');
  await expect(page.getByRole('heading', { level: 1, name: 'الإشعارات' })).toBeVisible();
  await page.waitForLoadState('networkidle');
  await expect(page.getByRole('region', { name: 'تحب نبلغك؟' })).toHaveCount(0);

  await page.goto('/me/settings/notifications');
  await page.waitForLoadState('networkidle');
  await expect(page.getByRole('heading', { name: 'الجهاز ده' })).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { asked?: boolean }).asked ?? false)).toBe(false);
});
