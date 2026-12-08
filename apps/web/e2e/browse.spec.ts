import { expect, test } from '@playwright/test';

import { appConfig } from '../src/config';
import { brokeredProperty, ownerProperty, place, provider, usedItem } from '../src/test/browse-fixtures';
import { nothingTerm } from '../src/test/browse-handlers';
import { apiControl, expectAccessible, resetApi, signIn } from './support';

const owner = `/real-estate/${ownerProperty.id ?? ''}`;
const brokered = `/real-estate/${brokeredProperty.id ?? ''}`;

test.beforeEach(() => resetApi());
test.afterAll(() => resetApi());

test('a list is drawn on the server and narrowed from its address', async ({ page }) => {
  await page.goto('/real-estate');

  await expect(page.getByRole('heading', { level: 1, name: 'العقارات' })).toBeVisible();
  await expect(page.getByRole('article')).toHaveCount(2);
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/real-estate$/);
  await expectAccessible(page);

  // A chip is a link: the list with one filter chosen, which search engines are told not to keep.
  await page.getByRole('link', { name: 'للإيجار', exact: true }).click();
  await expect(page).toHaveURL(/purpose=rent/);
  await expect(page.getByRole('link', { name: 'للإيجار', exact: true })).toHaveAttribute('aria-current', 'true');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);

  // The filter form is a GET form: it works with or without script.
  await page.getByText('فلترة وترتيب').click();
  await page.getByLabel('الترتيب').selectOption('price_asc');
  await page.getByRole('button', { name: 'طبّق' }).click();
  await expect(page).toHaveURL(/sort=price_asc/);
  await expect(page).toHaveURL(/purpose=rent/);
});

test('an empty list says why and offers two ways on', async ({ page }) => {
  await page.goto(`/real-estate?q=${encodeURIComponent(nothingTerm)}`);

  await expect(page.getByRole('heading', { name: 'مفيش نتايج بالمواصفات دي' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'امسح الفلاتر' }).last()).toHaveAttribute('href', '/real-estate');
  await expect(page.getByRole('link', { name: 'اكتب طلبك' })).toHaveAttribute('href', '/requests/new');
});

test("a list the API cannot give shows the API's message and a retry", async ({ page }) => {
  await apiControl({ browse: { listsFail: true } });
  await page.goto('/services');

  const alert = page.getByRole('alert').filter({ hasText: 'حصلت مشكلة' });

  await expect(alert).toBeVisible();
  await apiControl({ browse: { listsFail: false } });
  await alert.getByRole('button', { name: 'حاول تاني' }).click();
  await expect(page.getByRole('article')).toHaveCount(1);
});

test('a district page is its own indexable page', async ({ page }) => {
  await page.goto('/real-estate');
  await page.getByRole('navigation', { name: 'حسب المنطقة' }).getByRole('link').first().click();

  await expect(page).toHaveURL(/\/real-estate\/district\//);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('العقارات في');
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
  expect((await page.goto('/real-estate/district/nope'))?.status()).toBe(404);
});

test('a brokered property offers a viewing only: no owner, no number, no block (rule 4)', async ({ page, context }) => {
  await signIn(context);
  await page.goto(brokered);

  const article = page.locator('article[data-brokered="true"]');

  await expect(article.getByRole('heading', { name: 'بيتعرض عن طريق عاوز إيه' })).toBeVisible();
  await expect(article.getByRole('button', { name: 'احجز معاينة' })).toBeVisible();
  await expect(article.getByRole('button', { name: 'اظهر الرقم' })).toHaveCount(0);
  await expect(article.getByRole('heading', { name: 'المعلن' })).toHaveCount(0);
  await expect(article.locator('a[href^="tel:"], a[href*="wa.me"]')).toHaveCount(0);

  await article.getByRole('button', { name: 'خيارات تانية' }).click();
  await expect(article.getByRole('button', { name: 'بلّغ عن الإعلان' })).toBeVisible();
  await expect(article.getByRole('button', { name: 'احظر المعلن' })).toHaveCount(0);
  await expectAccessible(page);
});

test('an owner-listed property shows its advertiser and gives the number on request', async ({ page, context }) => {
  await signIn(context);
  await apiControl({ account: { needs_phone: false } });
  await page.goto(owner);

  await expect(page.getByRole('heading', { name: 'المعلن' })).toBeVisible();
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /large\.png/);
  await page.getByRole('button', { name: 'اظهر الرقم' }).click();
  await expect(page.getByRole('link', { name: /اتصال/ })).toHaveAttribute('href', 'tel:+201000000088');
  await expectAccessible(page);
});

test('a guest who taps the heart is sent to sign in and brought back', async ({ page }) => {
  await page.goto('/real-estate');
  await page.getByRole('button', { name: 'ضيف للمفضلة' }).first().click();

  await expect(page).toHaveURL('/sign-in?next=%2Freal-estate');
});

test('a saved item is in favorites, and comes off from there', async ({ page, context }) => {
  await signIn(context);
  await page.goto('/real-estate');
  await page.getByRole('button', { name: 'ضيف للمفضلة' }).first().click();
  await expect(page.getByText('اتضاف للمفضلة')).toBeVisible();

  await page.goto('/me/favorites');
  await expect(page.getByRole('link', { name: ownerProperty.title })).toBeVisible();
  await expectAccessible(page);

  await page.getByRole('button', { name: 'شيل من المفضلة' }).click();
  await expect(page.getByText('اتشال من المفضلة')).toBeVisible();
  await page.reload();
  await expect(page.getByText(/لسه مضفتش حاجة للمفضلة/)).toBeVisible();
});

test('a blocked account can be unblocked', async ({ page, context }) => {
  await signIn(context);
  await page.goto('/me/blocks');

  await expect(page.getByText('محمود عبد الله')).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'الغي الحظر' }).click();
  await expect(page.getByText('مفيش حد محظور.')).toBeVisible();
});

test('signed-in screens send a guest to sign in', async ({ page }) => {
  await page.goto('/me/favorites');
  await expect(page).toHaveURL('/sign-in?next=%2Fme%2Ffavorites');
});

test('the craftsman, place and second-hand pages show what the API gives', async ({ page }) => {
  await page.goto(`/services/${provider.id ?? ''}`);
  await expect(page.getByRole('heading', { level: 1, name: provider.display_name })).toBeVisible();
  await expect(page.getByText('شغل نضيف وفي الميعاد.')).toBeVisible();
  await expect(page.getByText('رد الصنايعي')).toBeVisible();
  await expectAccessible(page);

  await page.goto(`/places/${place.id ?? ''}`);
  await expect(page.getByRole('heading', { level: 1, name: place.name })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'مواعيد العمل' })).toBeVisible();
  // A place's number is public: shown at once.
  await expect(page.getByRole('link', { name: /اتصال/ })).toHaveAttribute('href', 'tel:+201000000077');
  await expect(page.getByRole('link', { name: 'الطريق' })).toHaveAttribute('href', /google\.com\/maps\/dir/);
  await expectAccessible(page);

  await page.goto(`/used/${usedItem.id ?? ''}`);
  await expect(page.getByRole('heading', { level: 1, name: usedItem.title })).toBeVisible();
  await expect(page.getByRole('button', { name: 'اظهر الرقم' })).toBeVisible();
  await expectAccessible(page);

  expect((await page.goto('/places/nope'))?.status()).toBe(404);
});

test('search groups what it found and says so when it found nothing', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('searchbox', { name: 'بحث' }).fill('سباك');
  await page.getByRole('searchbox', { name: 'بحث' }).press('Enter');

  await expect(page).toHaveURL('/search?q=%D8%B3%D8%A8%D8%A7%D9%83');
  await expect(page.getByRole('heading', { name: 'عقارات (2)' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'صنايعية (1)' })).toBeVisible();
  await expectAccessible(page);

  // The search page's box suggests as you type; a suggestion goes straight to its list.
  const box = page.getByRole('combobox', { name: 'بحث' });

  await box.fill('مط');
  await page.getByRole('option', { name: /مطاعم/ }).click();
  await expect(page).toHaveURL(/\/places\?category_id=/);

  await page.goto(`/search?q=${encodeURIComponent(nothingTerm)}`);
  await expect(page.getByRole('heading', { name: `ملقيناش نتايج لـ "${nothingTerm}"` })).toBeVisible();
});

// The results come with the page, not streamed after it: they are its largest paint (LCP on a slow
// phone, DECISIONS 114), and a streamed part shows only once scripts have run.
test('search results are in the page itself, even without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();

  await page.goto('/search?q=%D8%B3%D8%A8%D8%A7%D9%83');
  await expect(page.getByRole('heading', { name: 'عقارات (2)' })).toBeVisible();
  await context.close();
});

test('near me explains first, then orders by distance from a rounded position', async ({ page, context }) => {
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 30.371234, longitude: 30.509876 });
  await page.goto('/places');

  await page.getByRole('button', { name: 'قريب مني' }).click();
  await expect(page.getByText(/هنستخدم مكانك التقريبي/)).toBeVisible();
  await page.getByRole('button', { name: 'تمام، حدّد مكاني' }).click();

  await expect(page).toHaveURL(/lat=30\.371&lng=30\.51&sort=nearest/);
  await expect(page.getByText('الأقرب ليك أول')).toBeVisible();
});

test('the map is asked for, not loaded with the list', async ({ page }) => {
  await page.route('https://tiles.openfreemap.org/**', (route) => route.abort());
  await page.goto('/real-estate');

  const scripts = () =>
    page.evaluate(
      () => performance.getEntriesByType('resource').filter((entry) => entry.name.includes('maplibre')).length,
    );

  expect(await scripts()).toBe(0);
  await page.getByRole('link', { name: 'الخريطة' }).click();
  await expect(page).toHaveURL(/view=map/);
  await expect(page.getByRole('link', { name: 'عرض القايمة' })).toBeVisible();
  await expect(page.getByRole('article')).toHaveCount(2);
});

test('the lists and pages are English and left-to-right when English is chosen', async ({ page, context }) => {
  await context.addCookies([{ name: appConfig.localeCookie, value: 'en', url: 'http://localhost:3021' }]);
  await page.goto('/real-estate');

  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(page.getByRole('heading', { level: 1, name: 'Real estate' })).toBeVisible();
  await page.goto(brokered);
  await expect(page.getByRole('heading', { name: 'Listed through Awez Eh' })).toBeVisible();
  await expectAccessible(page);
});
