import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { type Page, expect, test } from '@playwright/test';

import { appConfig } from '../../src/config';

/**
 * The whole account flow against the real API (fake sign-in, the `log` confirmation driver).
 * The code is read from the backend's own log, where that driver writes it for developers;
 * the test never prints it. `AWEZ_SHOTS=1` keeps screenshots for the task's report.
 */
const backendLog =
  process.env.AWEZ_PHONE_LOG ??
  ['../../../awez-eh', '../../../../../awez-eh']
    .map((backend) => path.resolve(import.meta.dirname, '..', '..', backend, 'storage/logs/phone-verification.log'))
    .find((file) => existsSync(path.dirname(file))) ??
  '';

const shots =
  process.env.AWEZ_SHOTS === '1' ? path.resolve(import.meta.dirname, '../../../../docs/reports/img/002') : null;

async function shot(page: Page, name: string): Promise<void> {
  if (shots === null) {
    return;
  }

  mkdirSync(shots, { recursive: true });
  // A screenshot freezes the caret with an inline style; taken mid-hydration, React would see it.
  await page.waitForLoadState('networkidle');
  await page.screenshot({ path: path.join(shots, `${name}-${page.viewportSize()?.width ?? 0}.png`) });
}

function lastCode(): string {
  const lines = readFileSync(backendLog, 'utf8').trim().split('\n');

  return /code (\d+) for/.exec(lines.at(-1) ?? '')?.[1] ?? '';
}

const unique = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`;
const randomDigits = (count: number) => Array.from({ length: count }, () => Math.floor(Math.random() * 10)).join('');

test('the real API: sign in, onboarding, phone, profile, picture, notifications, sign out, delete', async ({
  page,
  context,
}, testInfo) => {
  test.setTimeout(90_000);

  const problems: string[] = [];

  page.on('console', (message) => {
    if (message.type() === 'error' && !/_next\/hmr|401 \(Unauthorized\)|422 \(Unprocessable/.test(message.text())) {
      problems.push(message.text());
    }
  });
  page.on('pageerror', (error) => problems.push(error.message));

  const email = `web-live-${testInfo.project.name}-${unique}@example.com`;
  const phone = `010${randomDigits(8)}`;

  // A new account lands in the onboarding, keeping where it was going.
  await page.goto('/sign-in?next=/me/profile');
  await shot(page, 'sign-in');
  await page.getByRole('textbox', { name: 'البريد الإلكتروني' }).fill(email);
  await page.getByRole('button', { name: 'دخول' }).click();
  await expect(page).toHaveURL(/\/welcome\?next=%2Fme%2Fprofile$/);
  await expect(page.getByRole('heading', { name: 'كل اللي محتاجه في مدينتك' })).toBeVisible();
  await shot(page, 'welcome-slide');

  await page.getByRole('button', { name: 'التالي' }).click();
  await page.getByRole('button', { name: 'التالي' }).click();
  await page.getByRole('button', { name: 'يلا نبدأ' }).click();

  const districts = page.getByRole('group', { name: 'انت ساكن فين؟' }).getByRole('button');

  await expect(districts.first()).toBeVisible();

  const district = (await districts.nth(1).textContent()) ?? '';

  await districts.nth(1).click();
  await shot(page, 'welcome-district');
  await page.getByRole('button', { name: 'يلا نبدأ' }).click();

  // No phone yet: the confirmation comes next.
  await expect(page).toHaveURL(/\/me\/phone\?next=%2Fme%2Fprofile$/);
  await page.getByRole('textbox', { name: 'رقم الموبايل' }).fill(phone);
  await shot(page, 'phone-start');
  await page.getByRole('button', { name: 'ابعت الكود' }).click();
  await expect(page.getByRole('heading', { name: 'اكتب الكود' })).toBeVisible();
  await shot(page, 'phone-code');

  await page.getByRole('textbox', { name: 'كود التأكيد' }).fill('000000');
  await page.getByRole('button', { name: 'تأكيد' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'فاضل 4 محاولات' })).toBeVisible();

  await expect.poll(() => lastCode().length).toBe(6);
  await page.getByRole('textbox', { name: 'كود التأكيد' }).fill(lastCode());
  await page.getByRole('button', { name: 'تأكيد' }).click();
  await expect(page.getByRole('heading', { name: 'رقمك اتأكد' })).toBeVisible();
  await shot(page, 'phone-done');
  await page.getByRole('link', { name: 'كمّل' }).click();

  // The profile: the district chosen in the onboarding is there; the name and picture change.
  await expect(page).toHaveURL(/\/me\/profile$/);
  await expect(page.getByRole('button', { name: district })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('textbox', { name: 'الاسم' }).fill('منى التجريبية');
  await page.getByRole('button', { name: 'احفظ' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'اتحفظ' })).toBeVisible();

  await page
    .getByLabel('غيّر الصورة', { exact: true })
    .and(page.locator('input'))
    .setInputFiles(path.resolve(import.meta.dirname, '../../public/icons/icon-192.png'));
  await expect(page.getByRole('img', { name: 'صورة منى التجريبية' })).toBeVisible({ timeout: 30_000 });
  await shot(page, 'profile');

  // Notification settings: a switch is sent at once and the API has it.
  await page.goto('/me/settings/notifications');

  const reviews = page.getByRole('switch', { name: 'التقييمات' });
  const before = await reviews.isChecked();

  await reviews.click({ force: true });
  await expect(reviews).toBeChecked({ checked: !before });
  await shot(page, 'notification-settings');
  await expect
    .poll(async () =>
      page.evaluate(
        async () => (await (await fetch('/api/proxy/v1/me/notification-preferences')).json()).data.push.reviews,
      ),
    )
    .toBe(!before);

  // The account: the confirmed number, read left-to-right.
  await page.goto('/me');
  await expect(page.getByText('رقم متأكد')).toBeVisible();
  await expect(page.getByText(`${phone.slice(0, 3)} ${phone.slice(3, 7)} ${phone.slice(7)}`)).toHaveAttribute(
    'dir',
    'ltr',
  );
  await shot(page, 'account');

  await page.getByRole('button', { name: 'تسجيل الخروج' }).click();
  await expect(page.getByRole('heading', { name: 'سجّل دخولك' })).toBeVisible();
  await shot(page, 'account-guest');

  // A signed-in screen without a session goes to sign-in and comes back.
  await page.goto('/me/settings/notifications');
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fme%2Fsettings%2Fnotifications$/);
  await page.getByRole('textbox', { name: 'البريد الإلكتروني' }).fill(email);
  await page.getByRole('button', { name: 'دخول' }).click();
  await expect(page).toHaveURL(/\/me\/settings\/notifications$/);

  // Delete: the warning, then the account and the cookie are gone.
  await page.goto('/me');
  await page.getByRole('button', { name: 'حذف الحساب' }).click();
  await expect(page.getByRole('dialog', { name: 'حذف الحساب؟' })).toBeVisible();
  await shot(page, 'delete-account');
  await page.getByRole('dialog').getByRole('button', { name: 'احذف' }).click();
  await expect(page).toHaveURL(/\/$/);
  expect((await context.cookies()).some(({ name }) => name === appConfig.sessionCookie)).toBe(false);

  // Nothing went wrong quietly on the way (a hydration mismatch, a thrown error).
  expect(problems).toEqual([]);
});

test('in English: the sign-in and account screens read left-to-right', async ({ page }) => {
  await page.goto('/me');
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await shot(page, 'account-guest-en');

  await page.goto('/sign-in');
  await expect(page.getByRole('heading', { name: 'Sign in to your account' })).toBeVisible();
  await shot(page, 'sign-in-en');

  await page.goto('/welcome');
  await expect(page.getByRole('heading', { name: 'Everything you need in your city' })).toBeVisible();
  await shot(page, 'welcome-slide-en');
});
