import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { type Page, expect, test } from '@playwright/test';

/**
 * Requests against the real API, with two new accounts that confirm their numbers (codes read
 * from the backend's log, never printed). The asker writes a used-item request with a photo (a
 * number in the text is refused first) and a craftsman request; the replier finds the first in
 * the feed, replies with a price and edits it; the asker reads the reply and closes the request;
 * the replier finds it closed under "replied". Both accounts are deleted. `AWEZ_SHOTS=1` keeps screenshots.
 */
const backend = ['../../../awez-eh', '../../../../../awez-eh']
  .map((folder) => path.resolve(import.meta.dirname, '..', '..', folder))
  .find((folder) => existsSync(path.join(folder, 'storage/logs')));
const backendLog = process.env.AWEZ_PHONE_LOG ?? path.join(backend ?? '', 'storage/logs/phone-verification.log');
const photo = path.resolve(import.meta.dirname, '../../../../docs/design/demo/img/ap1.jpg');

const shots =
  process.env.AWEZ_SHOTS === '1' ? path.resolve(import.meta.dirname, '../../../../docs/reports/img/005') : null;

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
/** Letters only: a run of digits in a request's text would meet the contact filter. */
const marker = (): string =>
  Array.from({ length: 6 }, () => String.fromCharCode(97 + Math.floor(Math.random() * 26))).join('');

/** Signs a new account in with the fake driver and confirms a number for it. */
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

/** Deletes the account, again while the API says "too many requests" (60 calls a minute). */
async function deleteAccount(page: Page): Promise<void> {
  await expect(async () => {
    await page.goto('/me');
    await page.getByRole('button', { name: 'حذف الحساب' }).click({ timeout: 5_000 });
    await page.getByRole('dialog').getByRole('button', { name: 'احذف' }).click();
    await expect(page).toHaveURL(/\/$/, { timeout: 5_000 });
  }).toPass({ timeout: 150_000, intervals: [20_000] });
}

function watch(page: Page, problems: string[]): void {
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
}

test('the real API: a request, a reply with a price and its edit, then closed', async ({
  page,
  browser,
  viewport,
  isMobile,
  hasTouch,
}, testInfo) => {
  test.setTimeout(480_000);

  const project = testInfo.project;
  const desktop = project.name === 'desktop';
  const asking = page;
  // The replier is a second browser, with the same screen as the asker's.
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
  const problems: string[] = [];
  const word = marker();
  const usedText = `عاوز غسالة مستعملة 7 كيلو بحالة كويسة ${word}`;

  watch(asking, problems);
  watch(replying, problems);

  await newResident(asking, `web-request-${project.name}-${word}@example.com`);
  await newResident(replying, `web-reply-${project.name}-${word}@example.com`);

  // The asker: a used-item request, refused for a number first, then sent with a photo.
  await asking.goto('/requests/new');
  await expect(asking.getByRole('heading', { level: 1, name: 'عاوز إيه؟' })).toBeVisible();
  await shot(asking, 'form-empty');
  await asking.getByRole('button', { name: 'مستعمل', exact: true }).click();
  await asking.getByRole('textbox', { name: 'طلبك بالتفصيل' }).fill(`${usedText} كلمني على 01012345678`);
  await asking.getByRole('group', { name: 'المنطقة' }).getByRole('button').first().click();
  await asking.getByRole('button', { name: 'انشر طلبي' }).click();
  await expect(asking.getByRole('textbox', { name: 'طلبك بالتفصيل' })).toHaveAttribute('aria-invalid', 'true');
  await shot(asking, 'form-refused');

  await asking.getByRole('textbox', { name: 'طلبك بالتفصيل' }).fill(usedText);
  await asking.getByRole('textbox', { name: 'الميزانية (اختياري)' }).fill('4000');
  await asking.getByLabel('الصور', { exact: true }).setInputFiles(photo);
  await expect(asking.getByText('الغلاف', { exact: true })).toBeVisible();
  await shot(asking, 'form-filled');
  await asking.getByRole('button', { name: 'انشر طلبي' }).click();
  await expect(asking).toHaveURL(/\/requests\/[0-9a-f-]{36}$/);
  await expect(asking.getByText(usedText)).toBeVisible();
  await expect(asking.getByText('لسه مفيش ردود. هنبعتلك إشعار أول ما حد يرد.')).toBeVisible();

  const usedPage = asking.url();

  // A craftsman request: the trade is asked for.
  await asking.goto('/requests/new');
  await asking.getByRole('button', { name: 'صنايعية' }).click();
  await asking.getByRole('group', { name: 'الصنعة' }).getByRole('button').first().click();
  await asking.getByRole('textbox', { name: 'طلبك بالتفصيل' }).fill(`محتاج سباك يغير خلاط المطبخ ${word}`);
  await asking.getByRole('group', { name: 'المنطقة' }).getByRole('button').first().click();
  await asking.getByRole('button', { name: 'انشر طلبي' }).click();
  await expect(asking).toHaveURL(/\/requests\/[0-9a-f-]{36}$/);

  await asking.goto('/requests?tab=mine');
  await expect(asking.getByText(usedText)).toBeVisible();
  await shot(asking, 'tab-mine');

  // The replier: finds it in the feed, replies with a price, then edits the reply.
  await replying.goto(`/requests?tab=open&q=${word}`);
  await expect(replying.getByText(usedText)).toBeVisible();
  await shot(replying, 'tab-open');
  await replying.getByText(usedText).click();
  await expect(replying.getByRole('heading', { name: 'عندك اللي يناسبه؟' })).toBeVisible();
  await replying.getByRole('textbox', { name: 'ردك' }).fill('عندي غسالة توشيبا 7 كيلو بحالة ممتازة');
  await replying.getByRole('textbox', { name: 'سعرك (اختياري)' }).fill('3500');
  await shot(replying, 'reply-form');
  await replying.getByRole('button', { name: 'ابعت الرد' }).click();
  await expect(replying.getByRole('button', { name: 'عدّل ردك' })).toBeVisible();
  await replying.getByRole('button', { name: 'عدّل ردك' }).click();
  await replying.getByRole('textbox', { name: 'ردك' }).fill('عندي غسالة توشيبا 7 كيلو، وأقدر أوصلها لحد البيت');
  await replying.getByRole('textbox', { name: 'سعرك (اختياري)' }).fill('3400');
  await replying.getByRole('button', { name: 'احفظ الرد' }).click();
  await expect(replying.getByText('عندي غسالة توشيبا 7 كيلو، وأقدر أوصلها لحد البيت')).toBeVisible();
  await expect(replying.getByText('3,400 ج.م')).toBeVisible();
  await shot(replying, 'replier-page');

  await replying.goto('/requests?tab=replied');
  await expect(replying.getByText(usedText)).toBeVisible();
  await shot(replying, 'tab-replied');

  // The asker reads the reply and closes the request.
  await asking.goto(usedPage);
  await expect(asking.getByRole('heading', { name: 'الردود (1)' })).toBeVisible();
  await expect(asking.getByText('عندي غسالة توشيبا 7 كيلو، وأقدر أوصلها لحد البيت')).toBeVisible();
  await expect(asking.getByText('3,400 ج.م')).toBeVisible();
  await shot(asking, 'owner-page');
  await asking.getByRole('button', { name: 'اقفل الطلب' }).click();
  await asking.getByRole('dialog').getByRole('button', { name: 'اقفله' }).click();
  await expect(asking.getByText('مقفول', { exact: true })).toBeVisible();

  // The replier: the API no longer shows the closed request's page; "replied" shows it closed, with the reply.
  await replying.goto(usedPage);
  await expect(replying.getByText('الطلب ده مش موجود أو مش متاح ليك.')).toBeVisible();
  await replying.goto('/requests?tab=replied');

  const closedCard = replying.getByRole('article').filter({ hasText: usedText });

  await expect(closedCard.getByText('مقفول', { exact: true })).toBeVisible();
  await expect(closedCard.getByText('عندي غسالة توشيبا 7 كيلو، وأقدر أوصلها لحد البيت')).toBeVisible();
  await shot(replying, 'replier-closed');

  if (!desktop) {
    // Once in English: the tabs read left to right.
    await asking.goto('/me');
    await asking.getByRole('button', { name: 'English' }).click();
    await expect(asking.locator('html')).toHaveAttribute('dir', 'ltr');
    await asking.goto('/requests?tab=mine');
    await expect(asking.getByRole('heading', { level: 1, name: 'Requests' })).toBeVisible();
    await shot(asking, 'tab-mine-en');
    await asking.goto(usedPage);
    await shot(asking, 'owner-page-en');
    await asking.goto('/me');
    await asking.getByRole('button', { name: 'العربية' }).click();
    await expect(asking.locator('html')).toHaveAttribute('dir', 'rtl');
  }

  await deleteAccount(replying);
  await deleteAccount(asking);

  expect(problems).toEqual([]);
});
