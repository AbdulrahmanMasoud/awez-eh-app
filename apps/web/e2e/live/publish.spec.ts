import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { type Page, expect, test } from '@playwright/test';

/**
 * Publishing against the real API: a new account confirms its number (the code read from the
 * backend's log, never printed), adds a property with a photo, keeps a used item as a draft and
 * sends it, makes a craftsman profile, adds a place and claims another, then deletes itself.
 * `AWEZ_SHOTS=1` keeps screenshots for the task's report.
 */
const backend = ['../../../awez-eh', '../../../../../awez-eh']
  .map((folder) => path.resolve(import.meta.dirname, '..', '..', folder))
  .find((folder) => existsSync(path.join(folder, 'storage/logs')));
const backendLog = process.env.AWEZ_PHONE_LOG ?? path.join(backend ?? '', 'storage/logs/phone-verification.log');
const photo = path.resolve(import.meta.dirname, '../../../../docs/design/demo/img/ap1.jpg');
const api = 'http://localhost:8020/api/v1';

const shots =
  process.env.AWEZ_SHOTS === '1' ? path.resolve(import.meta.dirname, '../../../../docs/reports/img/004') : null;

async function shot(page: Page, name: string): Promise<void> {
  if (shots === null) {
    return;
  }

  mkdirSync(shots, { recursive: true });
  // The map's tiles come from OpenFreeMap; a slow one must not hold the screenshot.
  await page.waitForLoadState('networkidle', { timeout: 10_000 }).catch(() => undefined);
  await page.screenshot({ path: path.join(shots, `${name}-${page.viewportSize()?.width ?? 0}.png`), fullPage: true });
}

function lastCode(): string {
  const lines = readFileSync(backendLog, 'utf8').trim().split('\n');

  return /code (\d+) for/.exec(lines.at(-1) ?? '')?.[1] ?? '';
}

const unique = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`;
const randomDigits = (count: number) => Array.from({ length: count }, () => Math.floor(Math.random() * 10)).join('');

/** A place of the demo city that nobody owns on the app: one per screen size, so the runs do not meet. */
async function claimablePlace(index: number): Promise<{ id: string; name: string }> {
  const answer = (await (
    await fetch(`${api}/places?per_page=50`, { headers: { Accept: 'application/json' } })
  ).json()) as {
    data: { id: string; name: string; claimable?: boolean }[];
  };
  const found = answer.data.filter((place) => place.claimable)[index];

  if (found === undefined) {
    throw new Error('The demo city has no place to claim.');
  }

  return found;
}

test('the real API: add a property, a used item, a profile and a place, claim a place', async ({
  page,
  context,
}, testInfo) => {
  test.setTimeout(420_000);

  const problems: string[] = [];

  page.on('console', (message) => {
    if (
      message.type() === 'error' &&
      !/_next\/hmr|401 \(Unauthorized\)|422 \(Unprocessable|409 \(Conflict|404 \(Not Found|429 \(Too Many Requests/.test(
        message.text(),
      )
    ) {
      problems.push(message.text());
    }
  });
  page.on('pageerror', (error) => problems.push(error.message));
  // A 404 is expected once: an account without a craftsman profile asks for it (`null` then). Any other is a problem.
  page.on('response', (response) => {
    if (response.status() === 404 && !response.url().endsWith('/api/proxy/v1/me/provider')) {
      problems.push(`404 ${response.url()}`);
    }
  });
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 30.3725, longitude: 30.5233 });

  const desktop = testInfo.project.name === 'desktop';

  // A new account with a confirmed number.
  await page.goto('/sign-in?next=/add');
  await page
    .getByRole('textbox', { name: 'البريد الإلكتروني' })
    .fill(`web-publish-${testInfo.project.name}-${unique}@example.com`);
  await page.getByRole('button', { name: 'دخول' }).click();
  await expect(page).toHaveURL(/\/welcome/);
  await page.goto('/add/used');
  await expect(page.getByRole('heading', { name: 'أكّد رقمك الأول' })).toBeVisible();
  await shot(page, 'phone-gate');
  await page.getByRole('link', { name: 'تأكيد الرقم' }).click();
  await page.getByRole('textbox', { name: 'رقم الموبايل' }).fill(`010${randomDigits(8)}`);
  const before = lastCode();

  await page.getByRole('button', { name: 'ابعت الكود' }).click();
  await expect(page.getByRole('heading', { name: 'اكتب الكود' })).toBeVisible();
  // The log's last line is this account's code once it differs from the one before.
  await expect.poll(() => lastCode() !== before && lastCode().length === 6).toBe(true);
  await page.getByRole('textbox', { name: 'كود التأكيد' }).fill(lastCode());
  await page.getByRole('button', { name: 'تأكيد' }).click();
  await expect(page.getByRole('heading', { name: 'رقمك اتأكد' })).toBeVisible();

  await page.goto('/add');
  await expect(page.getByRole('heading', { level: 1, name: 'عاوز تضيف إيه؟' })).toBeVisible();
  await shot(page, 'add');

  // A property for sale, with a photo, sent to review.
  await page.getByRole('link', { name: 'عقار للبيع' }).click();
  await expect(page.getByRole('textbox', { name: 'العنوان' })).toBeVisible();
  await shot(page, 'property-empty');
  await page.getByRole('button', { name: 'انشر الإعلان' }).click();
  await expect(page.getByText('اختار المنطقة.')).toBeVisible();
  await shot(page, 'property-errors');

  await page.getByRole('group', { name: 'نوع العقار' }).getByRole('button').first().click();
  await page.getByLabel('الصور', { exact: true }).setInputFiles(photo);
  await expect(page.getByText('الغلاف', { exact: true })).toBeVisible();
  await page.getByRole('textbox', { name: 'العنوان' }).fill('شقة 3 غرف للبيع قريبة من الجامعة');
  await page.getByRole('textbox', { name: 'السعر (ج.م)' }).fill('1850000');
  await page.getByRole('textbox', { name: 'المساحة (م²)' }).fill('140');
  await page.getByRole('textbox', { name: 'الوصف' }).fill('الدور التالت، تشطيب سوبر لوكس، فيها أسانسير وجراج.');
  await page.getByRole('group', { name: 'المنطقة' }).getByRole('button').first().click();
  await page.getByRole('button', { name: 'استخدم مكاني' }).click();
  await expect(page.getByText('المكان متحدد')).toBeVisible();
  await expect(page.getByText(/بيترفع|بنجهّز/)).toHaveCount(0, { timeout: 30_000 });
  await shot(page, 'property-filled');
  await page.getByRole('button', { name: 'انشر الإعلان' }).click();
  await expect(page).toHaveURL(/\/me\/listings\?kind=properties/);

  const property = page.getByRole('listitem').filter({ hasText: 'شقة 3 غرف للبيع قريبة من الجامعة' });

  await expect(property.getByText('قيد المراجعة')).toBeVisible();
  await shot(page, 'my-listings');

  // A used item kept as the API's draft, then sent to review from My listings.
  await page.goto('/add/used');
  await page.getByRole('group', { name: 'القسم' }).getByRole('button').first().click();
  await page.getByRole('group', { name: 'الحالة' }).getByRole('button').first().click();
  await page.getByRole('textbox', { name: 'العنوان' }).fill('غسالة توشيبا 7 كيلو');
  await page.getByRole('textbox', { name: /السعر/ }).fill('4500');
  await page.getByRole('textbox', { name: 'الوصف' }).fill('شغالة كويس، استعمال سنتين، معاها الضمان.');
  await page.getByRole('group', { name: 'المنطقة' }).getByRole('button').first().click();
  await shot(page, 'used-filled');
  await page.getByRole('button', { name: 'احفظه مسودة' }).click();
  await expect(page).toHaveURL(/kind=used-items/);

  const used = page.getByRole('listitem').filter({ hasText: 'غسالة توشيبا 7 كيلو' });

  await expect(used.getByText('مسودة')).toBeVisible();
  await used.getByRole('button', { name: 'ابعته للمراجعة' }).click();
  await expect(used.getByText('قيد المراجعة')).toBeVisible();

  // The craftsman profile.
  await page.goto('/me/provider');
  await expect(page.getByRole('heading', { name: 'اشتغل معانا كصنايعي' })).toBeVisible();
  await page.getByRole('textbox', { name: 'الاسم اللي الناس هتشوفه' }).fill('الأسطى محمود السباك');
  await page
    .getByRole('group', { name: /الصنعة/ })
    .getByRole('button')
    .first()
    .click();
  await page.getByRole('group', { name: 'المنطقة' }).getByRole('button').first().click();
  await page.getByRole('button', { name: 'استخدم مكاني' }).click();
  await shot(page, 'provider-new');
  await page.getByRole('button', { name: 'ابعت البروفايل للمراجعة' }).click();
  await expect(page.getByRole('heading', { name: 'علامة "موثّق"' })).toBeVisible();
  await shot(page, 'provider-pending');

  // The verified badge: both sides of the ID, sent in one multipart form.
  await page.getByLabel('وش البطاقة', { exact: true }).setInputFiles(photo);
  await page.getByLabel('ضهر البطاقة', { exact: true }).setInputFiles(photo);
  await page.getByRole('button', { name: 'ابعت للتوثيق' }).click();
  await expect(page.getByText(/طلب التوثيق قيد المراجعة|اتبعت\. هنبلغك بالقرار\./)).toBeVisible();
  await shot(page, 'provider-verification');

  // A place of the account's own.
  await page.goto('/add/place');
  await page.getByRole('textbox', { name: 'اسم المكان' }).fill(`مخبز التجربة ${unique}`);
  await page.getByRole('group', { name: 'القسم' }).getByRole('button').first().click();
  await page.getByRole('group', { name: 'المنطقة' }).getByRole('button').first().click();
  await page.getByRole('button', { name: 'استخدم مكاني' }).click();
  await page.getByRole('textbox', { name: /رقم التليفون/ }).fill(`010${randomDigits(8)}`);
  await shot(page, 'place-filled');
  await page.getByRole('button', { name: 'انشر الإعلان' }).click();
  await expect(page).toHaveURL(/kind=places/);
  await page
    .getByRole('link', { name: /^إدارة المكان/ })
    .first()
    .click();
  await expect(page.getByRole('heading', { name: 'المنيو والمنتجات' })).toBeVisible();

  // An item on its menu, then an offer for the next few Cairo days.
  await page.getByRole('textbox', { name: 'الاسم', exact: true }).fill('عيش بلدي');
  await page.getByRole('textbox', { name: /^السعر \(ج\.م\)/ }).fill('5');
  await page.getByRole('button', { name: 'ضيف منتج' }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'عيش بلدي' })).toBeVisible();

  const cairoDay = (offset: number): string =>
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(Date.now() + offset * 86_400_000);

  await page.getByRole('textbox', { name: 'العرض', exact: true }).fill('خصم 10% على المخبوزات');
  await page.getByLabel('من يوم', { exact: true }).fill(cairoDay(0));
  await page.getByLabel('لحد يوم', { exact: true }).fill(cairoDay(3));
  await page.getByRole('button', { name: 'ضيف عرض' }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'خصم 10% على المخبوزات' })).toBeVisible();
  await shot(page, 'place-manage');

  // "This is my place" on a place nobody owns.
  const place = await claimablePlace(desktop ? 1 : 0);

  await page.goto(`/places/${place.id}`);
  await page.getByRole('link', { name: 'ده محلك؟ اطلب إنه يبقى بتاعك' }).click();
  await page.getByRole('textbox', { name: 'إنت مين بالنسبة للمكان؟' }).fill('أنا صاحب المكان ومعايا السجل التجاري.');
  await page.getByLabel('صور الإثبات (من 1 لـ 3)', { exact: true }).setInputFiles(photo);
  await shot(page, 'claim');
  await page.getByRole('button', { name: 'ابعت الطلب' }).click();
  await expect(page).toHaveURL(/kind=place-claims/);
  await expect(page.getByRole('listitem').filter({ hasText: place.name }).getByText('قيد المراجعة')).toBeVisible();
  await shot(page, 'claims');

  if (!desktop) {
    // Once in English: the add screen reads left-to-right.
    await page.goto('/me');
    await page.getByRole('button', { name: 'English' }).click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await page.goto('/add');
    await expect(page.getByRole('heading', { level: 1, name: 'What would you like to add?' })).toBeVisible();
    await shot(page, 'add-en');
    await page.goto('/me/listings');
    await shot(page, 'my-listings-en');
    await page.goto('/me');
    await page.getByRole('button', { name: 'العربية' }).click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  }

  // The test account goes, with what it published. This run does a resident's half hour of
  // publishing in about a minute, past the API's 60 calls a minute for one account: the screen
  // then shows the API's "too many requests", and the deletion is tried again as it asks.
  await expect(async () => {
    await page.goto('/me');
    await page.getByRole('button', { name: 'حذف الحساب' }).click({ timeout: 5_000 });
    await page.getByRole('dialog').getByRole('button', { name: 'احذف' }).click();
    await expect(page).toHaveURL(/\/$/, { timeout: 5_000 });
  }).toPass({ timeout: 150_000, intervals: [20_000] });

  expect(problems).toEqual([]);
});
