import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { type Page, expect, test } from '@playwright/test';

import { appConfig } from '../../src/config';

/**
 * Browsing the demo city through the real API: the lists, the four kinds of page, the brokered
 * rule, search, and a new account's favorites, contact and blocks. `AWEZ_SHOTS=1` keeps
 * screenshots for the task's report. The account it makes is deleted at the end.
 */
const shots =
  process.env.AWEZ_SHOTS === '1' ? path.resolve(import.meta.dirname, '../../../../docs/reports/img/003') : null;

async function shot(page: Page, name: string, settled = true): Promise<void> {
  if (shots === null) {
    return;
  }

  mkdirSync(shots, { recursive: true });

  // A map keeps asking for tiles: it is drawn once its canvas is there, not when the network rests.
  if (settled) {
    await page.waitForLoadState('networkidle');
  }

  await page.screenshot({ path: path.join(shots, `${name}-${page.viewportSize()?.width ?? 0}.png`) });
}

const unique = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`;
const randomDigits = (count: number) => Array.from({ length: count }, () => Math.floor(Math.random() * 10)).join('');

/** The backend's `log` driver writes the code there for developers; the test never prints it. */
const backendLog =
  process.env.AWEZ_PHONE_LOG ??
  ['../../../awez-eh', '../../../../../awez-eh']
    .map((backend) => path.resolve(import.meta.dirname, '..', '..', backend, 'storage/logs/phone-verification.log'))
    .find((file) => existsSync(path.dirname(file))) ??
  '';

function lastCode(): string {
  const lines = readFileSync(backendLog, 'utf8').trim().split('\n');

  return /code (\d+) for/.exec(lines.at(-1) ?? '')?.[1] ?? '';
}

/** A new account through the onboarding, its number confirmed or left for later. */
async function newAccount(page: Page, email: string, next: string, confirm: boolean): Promise<void> {
  await page.goto(`/sign-in?next=${encodeURIComponent(next)}`);
  await page.getByRole('textbox', { name: 'البريد الإلكتروني' }).fill(email);
  await page.getByRole('button', { name: 'دخول' }).click();
  await page.getByRole('button', { name: 'التالي' }).click();
  await page.getByRole('button', { name: 'التالي' }).click();
  await page.getByRole('button', { name: 'يلا نبدأ' }).click();
  await page.getByRole('group', { name: 'انت ساكن فين؟' }).getByRole('button').nth(1).click();
  await page.getByRole('button', { name: 'يلا نبدأ' }).click();

  if (!confirm) {
    await page.getByRole('link', { name: 'بعدين' }).click();

    return;
  }

  await page.getByRole('textbox', { name: 'رقم الموبايل' }).fill(`010${randomDigits(8)}`);
  await page.getByRole('button', { name: 'ابعت الكود' }).click();
  await expect(page.getByRole('heading', { name: 'اكتب الكود' })).toBeVisible();
  await expect.poll(() => lastCode().length).toBe(6);
  await page.getByRole('textbox', { name: 'كود التأكيد' }).fill(lastCode());
  await page.getByRole('button', { name: 'تأكيد' }).click();
  await expect(page.getByRole('heading', { name: 'رقمك اتأكد' })).toBeVisible();
  await page.getByRole('link', { name: 'كمّل' }).click();
}

async function deleteAccount(page: Page): Promise<void> {
  await page.goto('/me');
  await page.getByRole('button', { name: 'حذف الحساب' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'احذف' }).click();
  await expect(page).toHaveURL(/\/$/);
}

/** The first card of a list, opened: its page's address. */
async function openFirst(page: Page, cards = page.getByRole('article')): Promise<string> {
  await expect(cards.first()).toBeVisible();
  await cards.first().getByRole('link').first().click();
  await page.waitForURL((url) => /\/[0-9a-z-]{20,}$/.test(url.pathname));

  return new URL(page.url()).pathname;
}

test('the real API: lists, pages, the brokered rule, search', async ({ page }) => {
  test.setTimeout(240_000);

  const problems: string[] = [];

  page.on('console', (message) => {
    if (message.type() === 'error' && !/_next\/hmr|tiles\.openfreemap|401 \(Unauthorized\)/.test(message.text())) {
      problems.push(message.text());
    }
  });
  page.on('pageerror', (error) => problems.push(error.message));

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'طوارئ؟ صنايعي في 30 دقيقة' })).toBeVisible();
  await shot(page, 'home');

  await page.goto('/real-estate');
  await expect(page.getByRole('article').first()).toBeVisible();
  await shot(page, 'real-estate');
  await page.getByRole('link', { name: 'للإيجار', exact: true }).click();
  await expect(page).toHaveURL(/purpose=rent/);
  await page.getByText('فلترة وترتيب').click();
  await expect(page.getByLabel('الغرض')).toHaveValue('rent');
  await shot(page, 'real-estate-filters');

  await page.goto('/real-estate?view=map');
  await expect(page.locator('.maplibregl-canvas')).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(2500);
  await shot(page, 'real-estate-map', false);

  // Rule 4 against the real data: a brokered listing offers a viewing, nothing else.
  await page.goto('/real-estate?brokered=true');
  await openFirst(page);

  const brokered = page.locator('article[data-brokered="true"]');

  await expect(brokered.getByRole('heading', { name: 'بيتعرض عن طريق عاوز إيه' })).toBeVisible();
  await expect(brokered.getByRole('button', { name: 'احجز معاينة' })).toBeVisible();
  await expect(brokered.getByRole('button', { name: 'اظهر الرقم' })).toHaveCount(0);
  await expect(brokered.getByRole('heading', { name: 'المعلن' })).toHaveCount(0);
  await shot(page, 'property-brokered');

  await page.goto('/real-estate');
  await openFirst(page, page.locator('article[data-brokered="false"]'));
  await expect(page.getByRole('heading', { name: 'المعلن' })).toBeVisible();
  await shot(page, 'property-owner');

  await page.goto('/services');
  await shot(page, 'services');
  await openFirst(page);
  await expect(page.getByRole('heading', { name: 'التقييمات' })).toBeVisible();
  await shot(page, 'provider');

  await page.goto('/places');
  await shot(page, 'places');
  await openFirst(page);
  await expect(page.getByRole('heading', { name: 'مواعيد العمل' })).toBeVisible();
  await shot(page, 'place');

  await page.goto('/used');
  await shot(page, 'used');
  await openFirst(page);
  await expect(page.getByText('نصيحة: اتقابلوا في مكان عام')).toBeVisible();
  await shot(page, 'used-item');

  await page.goto('/search');

  const box = page.getByRole('combobox', { name: 'بحث' });

  await box.fill('سب');
  await expect(page.getByRole('listbox', { name: 'اقتراحات' }).getByRole('option').first()).toBeVisible();
  await shot(page, 'search-suggestions');
  await page.goto(`/search?q=${encodeURIComponent('سباك')}`);
  await expect(page.getByRole('heading', { name: /^صنايعية \(\d+\)$/ })).toBeVisible();
  await shot(page, 'search-results');

  await page.goto('/categories');
  await shot(page, 'categories');

  expect(problems).toEqual([]);
});

test('the real API: a new account saves, is asked for its number, blocks and unblocks', async ({ page }, testInfo) => {
  test.setTimeout(240_000);

  // An owner-listed property to come back to.
  await page.goto('/real-estate');

  const property = await openFirst(page, page.locator('article[data-brokered="false"]'));

  // A new account, onboarding passed, the number left for later.
  await newAccount(page, `web-browse-${testInfo.project.name}-${unique}@example.com`, property, false);
  await expect(page).toHaveURL(new RegExp(`${property}$`));

  // The API asks for a confirmed number before it gives the advertiser's.
  await page.getByRole('button', { name: 'اظهر الرقم' }).click();
  await expect(page.getByRole('link', { name: 'أكّد رقمك' })).toBeVisible();
  await shot(page, 'contact-phone-required');

  await page.getByRole('button', { name: 'ضيف للمفضلة' }).first().click();
  await expect(page.getByText('اتضاف للمفضلة')).toBeVisible();
  await page.goto('/me/favorites');
  await expect(page.getByRole('listitem').first()).toBeVisible();
  await shot(page, 'favorites');
  await page.getByRole('button', { name: 'شيل من المفضلة' }).first().click();
  await expect(page.getByText('اتشال من المفضلة')).toBeVisible();

  // Blocking a seller, then lifting it from the account.
  await page.goto('/used');
  await openFirst(page);
  await page.getByRole('button', { name: 'خيارات تانية' }).click();
  await page.getByRole('button', { name: 'احظر المعلن' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'احظر', exact: true }).click();
  // The seller's listings are hidden from now on: the page goes back to the list.
  await expect(page).toHaveURL(/\/used$/);
  await page.goto('/me/blocks');
  await expect(page.getByRole('button', { name: 'الغي الحظر' })).toBeVisible();
  await shot(page, 'blocks');
  await page.getByRole('button', { name: 'الغي الحظر' }).click();
  await expect(page.getByText('مفيش حد محظور.')).toBeVisible();

  await deleteAccount(page);
});

test('the real API: a confirmed account asks for a number, reports, and asks for a viewing', async ({
  page,
}, testInfo) => {
  test.setTimeout(240_000);

  await page.goto('/services');

  const craftsman = await openFirst(page);

  await newAccount(page, `web-contact-${testInfo.project.name}-${unique}@example.com`, craftsman, true);
  await expect(page).toHaveURL(new RegExp(`${craftsman}$`));
  // The demo city's advertisers have no number on their accounts, so the API refuses every
  // reveal (`contact_unavailable`); its words are shown. The number itself is tested against the
  // stand-in API (e2e/browse.spec.ts).
  await page.getByRole('button', { name: 'اظهر الرقم' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'مش متاح' })).toBeVisible();
  await shot(page, 'contact-unavailable');

  await page.goto('/used');
  await openFirst(page);
  await page.getByRole('button', { name: 'خيارات تانية' }).click();
  await page.getByRole('button', { name: 'بلّغ عن الإعلان' }).click();
  await page.getByLabel('السبب').selectOption('spam');
  await shot(page, 'report');
  await page.getByRole('button', { name: 'ابعت البلاغ' }).click();
  await expect(page.getByText('البلاغ وصل.')).toBeVisible();
  await page.getByRole('button', { name: 'إغلاق' }).last().click();

  await page.goto('/real-estate?brokered=true');
  await openFirst(page);
  await page.getByRole('button', { name: 'احجز معاينة' }).click();
  await page.getByLabel('اليوم').selectOption({ index: 2 });
  await page.getByLabel('الساعة').selectOption({ index: 3 });
  await shot(page, 'viewing');
  await page.getByRole('button', { name: 'ابعت الطلب' }).click();
  await expect(page.getByRole('heading', { name: 'طلب المعاينة اتبعت' })).toBeVisible();
  await shot(page, 'viewing-sent');
  await page.getByRole('button', { name: 'إغلاق' }).last().click();

  await deleteAccount(page);
});

test('in English: a list and a brokered listing read left-to-right', async ({ page, context }) => {
  await context.addCookies([{ name: appConfig.localeCookie, value: 'en', url: 'http://localhost:3020' }]);
  await page.goto('/real-estate');
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await shot(page, 'real-estate-en');

  await page.goto('/real-estate?brokered=true');
  await openFirst(page);
  await expect(page.getByRole('heading', { name: 'Listed through Awez Eh' })).toBeVisible();
  await shot(page, 'property-brokered-en');
});
