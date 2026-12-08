import { expect, test } from '@playwright/test';

import { ownerProperty, place, provider } from '../src/test/browse-fixtures';
import { apiAnswers, expectAccessible } from './support';

test.beforeEach(() => apiAnswers('ok'));
test.afterAll(() => apiAnswers('ok'));

test('the home shell is Arabic, right-to-left and follows the demo', async ({ page }) => {
  await page.goto('/');

  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page).toHaveTitle('عاوز إيه؟');

  const header = page.locator('header');

  await expect(header.getByRole('heading', { level: 1, name: 'عاوز إيه النهارده؟' })).toBeVisible();
  await expect(header.getByLabel('المدينة: مدينة السادات')).toBeVisible();
  await expect(header.getByRole('searchbox', { name: 'بحث' })).toBeVisible();
  await expect(header.getByRole('link', { name: /اكتب طلبك/ })).toBeVisible();

  const nav = page.getByRole('navigation', { name: 'التنقل الرئيسي' });

  await expect(nav.getByRole('link')).toHaveText(['الرئيسية', 'الأقسام', 'أضف', 'الطلبات', 'حسابي']);
  await expect(nav.getByRole('link', { name: 'الرئيسية' })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('heading', { name: 'طوارئ؟ صنايعي في 30 دقيقة' })).toBeVisible();

  // Readex Pro comes from the app itself: no request leaves for a font host.
  const fonts = await page.evaluate(() =>
    performance
      .getEntriesByType('resource')
      .filter((entry) => /\.woff2?($|\?)/.test(entry.name))
      .map((entry) => new URL(entry.name).host),
  );

  expect(fonts.length).toBeGreaterThan(0);
  expect(new Set(fonts)).toEqual(new Set(['localhost:3021']));

  await expectAccessible(page);
});

test('nothing scrolls sideways and the navigation stays reachable', async ({ page }) => {
  await page.goto('/');

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  const nav = await page.getByRole('navigation', { name: 'التنقل الرئيسي' }).boundingBox();
  const viewport = page.viewportSize();

  expect(overflow).toBe(0);
  expect(nav && viewport && nav.y + nav.height).toBe(viewport?.height);
});

test('a skeleton shows while the configuration loads', async ({ page }) => {
  await apiAnswers('slow');
  // The header is sent at once and the rest streams in: do not wait for the whole page.
  await page.goto('/', { waitUntil: 'commit' });

  await expect(page.getByRole('heading', { level: 1, name: 'عاوز إيه النهارده؟' })).toBeVisible();

  await expect(page.locator('[aria-busy="true"]')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'طوارئ؟ صنايعي في 30 دقيقة' })).toBeVisible();
});

test('an API failure shows its message and a retry that works', async ({ page }) => {
  await apiAnswers('error');
  await page.goto('/');

  const alert = page.getByRole('alert').filter({ hasText: 'حصلت مشكلة' });

  await expect(alert).toContainText('حصلت مشكلة عندنا. جرّب تاني بعد شوية.');
  await expectAccessible(page);

  await apiAnswers('ok');
  await alert.getByRole('button', { name: 'حاول تاني' }).click();

  await expect(page.getByRole('heading', { name: 'طوارئ؟ صنايعي في 30 دقيقة' })).toBeVisible();
});

test('every place of the navigation opens', async ({ page }) => {
  await page.goto('/');

  for (const [name, path] of [
    ['الأقسام', '/categories'],
    ['أضف', '/add'],
    ['الطلبات', '/requests'],
    ['حسابي', '/me'],
  ] as const) {
    await page.getByRole('navigation', { name: 'التنقل الرئيسي' }).getByRole('link', { name }).click();
    await expect(page).toHaveURL(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('link', { name, exact: true })).toHaveAttribute('aria-current', 'page');
  }
});

test('the keyboard reaches the content first and shows where it is', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');

  const skip = page.getByRole('link', { name: 'انتقل للمحتوى' });

  await expect(skip).toBeFocused();
  await expect(skip).toBeVisible();
});

test('an unknown address answers 404 with a way home', async ({ page }) => {
  const response = await page.goto('/no-such-page');

  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'الصفحة مش موجودة' })).toBeVisible();
  await page.getByRole('link', { name: 'ارجع للرئيسية' }).click();
  await expect(page).toHaveURL('/');
});

// The pages anyone reaches signed out. Google's own script on the sign-in screen is not ours to
// shrink and loads after the page: it is kept out of the count, and out of the test. The map is
// not counted either: it loads only when asked for (`?view=map`).
for (const path of [
  '/',
  '/sign-in',
  '/real-estate',
  `/real-estate/${ownerProperty.id ?? ''}`,
  `/services/${provider.id ?? ''}`,
  `/places/${place.id ?? ''}`,
  '/search?q=%D8%B3%D8%A8%D8%A7%D9%83',
  '/categories',
  // Signed-in screens a guest also opens (the home's cards lead there): only their guest part.
  '/requests',
  '/bookings',
  '/urgent',
]) {
  test(`the first load of ${path} stays under the JavaScript budget`, async ({ page }, testInfo) => {
    await page.route('https://accounts.google.com/**', (route) => route.abort());
    // Before the service worker exists, so every script comes over the network, compressed.
    await page.goto(path, { waitUntil: 'networkidle' });

    const scripts = await page.evaluate(() =>
      performance
        .getEntriesByType('resource')
        .filter((entry): entry is PerformanceResourceTiming => entry instanceof PerformanceResourceTiming)
        .filter((entry) => entry.initiatorType === 'script' || /\.js($|\?)/.test(entry.name))
        .filter((entry) => new URL(entry.name).origin === window.location.origin)
        .map((entry) => ({ name: new URL(entry.name).pathname, bytes: entry.encodedBodySize })),
    );
    const total = scripts.reduce((sum, script) => sum + script.bytes, 0);

    testInfo.annotations.push({ type: 'first-load-js', description: `${(total / 1024).toFixed(1)} KB compressed` });
    console.log(`First-load JS of ${path}: ${(total / 1024).toFixed(1)} KB compressed in ${scripts.length} files`);

    expect(scripts.length).toBeGreaterThan(0);
    expect(scripts.every((script) => script.bytes > 0)).toBe(true);
    // CLAUDE.md, budgets: under 150 KB gzipped for a public page.
    expect(total).toBeLessThan(150 * 1024);
  });
}
