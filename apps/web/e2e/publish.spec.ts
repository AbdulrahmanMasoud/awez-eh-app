import { type Page, expect, test } from '@playwright/test';

import { phone, pixel } from '../src/test/fixtures';
import { claimablePlace, myProperty, rejectedUsedItem } from '../src/test/publish-fixtures';
import { apiControl, expectAccessible, resetApi, signIn } from './support';

const png = Buffer.from(pixel.split(',')[1] ?? '', 'base64');

test.beforeEach(() => resetApi());
test.afterAll(() => resetApi());

/** A signed-in account with a confirmed number: it may publish. */
async function publisher(page: Page): Promise<void> {
  await signIn(page.context());
  await apiControl({ account: { needs_phone: false, phone: phone.confirmed } });
  await page.context().grantPermissions(['geolocation']);
  await page.context().setGeolocation({ latitude: 30.38, longitude: 30.52 });
}

test('the add screen offers each kind, and a form asks a guest to sign in', async ({ page }) => {
  await page.goto('/add');

  await expect(page.getByRole('heading', { level: 1, name: 'عاوز تضيف إيه؟' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'عقار للبيع' })).toHaveAttribute('href', '/add/property?purpose=sale');
  await expect(page.getByRole('link', { name: /خدمة \/ صنايعي/ })).toHaveAttribute('href', '/me/provider');
  await expectAccessible(page);

  await page.getByRole('link', { name: 'حاجة مستعملة' }).click();
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fadd%2Fused/);
});

test('an account without a confirmed number is sent to confirm it, and back', async ({ page }) => {
  await signIn(page.context());
  await page.goto('/add/used');

  await expect(page.getByRole('heading', { name: 'أكّد رقمك الأول' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'تأكيد الرقم' })).toHaveAttribute('href', '/me/phone?next=%2Fadd%2Fused');
});

test('a property goes to review with its photo, and shows in My listings', async ({ page }) => {
  await publisher(page);
  await page.goto('/add/property?purpose=sale');

  await expect(page.getByRole('heading', { level: 1, name: 'أضف عقار' })).toBeVisible();
  await page.getByRole('button', { name: 'شقة', exact: true }).click();
  await page
    .getByLabel('الصور', { exact: true })
    .setInputFiles({ name: 'flat.png', mimeType: 'image/png', buffer: png });
  await expect(page.getByText('الغلاف', { exact: true })).toBeVisible();
  await page.getByRole('textbox', { name: 'العنوان' }).fill('شقة 3 غرف للبيع في المنطقة السابعة');
  await page.getByRole('textbox', { name: 'السعر (ج.م)' }).fill('1800000');
  await page.getByRole('textbox', { name: 'المساحة (م²)' }).fill('120');
  await page.getByRole('textbox', { name: 'الوصف' }).fill('الدور التالت، تشطيب سوبر لوكس، قريبة من الجامعة.');
  await page.getByRole('group', { name: 'المنطقة' }).getByRole('button').first().click();
  await page.getByRole('button', { name: 'استخدم مكاني' }).click();
  await expect(page.getByText('المكان متحدد')).toBeVisible();
  await expectAccessible(page);

  await page.getByRole('button', { name: 'انشر الإعلان' }).click();

  await expect(page).toHaveURL(/\/me\/listings\?kind=properties/);

  const row = page.getByRole('listitem').filter({ hasText: 'شقة 3 غرف للبيع في المنطقة السابعة' });

  await expect(row.getByText('قيد المراجعة')).toBeVisible();
  await expect(row.getByRole('button', { name: 'اقفله' })).toBeVisible();
  await expectAccessible(page);
});

test('what was being written comes back after a reload', async ({ page }) => {
  await publisher(page);
  await page.goto('/add/property?purpose=rent');
  await page.getByRole('textbox', { name: 'العنوان' }).fill('شقة على النيل للإيجار');
  // The draft is written half a second after the last change.
  await page.waitForTimeout(800);
  await page.reload();

  await expect(page.getByText('رجّعنالك اللي كنت كاتبه.')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'العنوان' })).toHaveValue('شقة على النيل للإيجار');
});

test('a form says when the device is offline, and keeps what was written', async ({ page }) => {
  await publisher(page);
  await page.goto('/add/used');
  await expect(page.getByRole('textbox', { name: 'العنوان' })).toBeVisible();

  await page.context().setOffline(true);
  await expect(page.getByText('مفيش نت دلوقتي. اللي كتبته محفوظ على جهازك')).toBeVisible();
  await page.context().setOffline(false);
});

test('My listings: moves the API allows, and why a listing was rejected', async ({ page }) => {
  await publisher(page);
  await page.goto('/me/listings');

  const row = page.getByRole('listitem').filter({ hasText: myProperty.title });

  await expect(row.getByText('منشور')).toBeVisible();
  await row.getByRole('button', { name: 'وقّفه مؤقتًا' }).click();
  await expect(row.getByText('متوقف مؤقتًا')).toBeVisible();
  await expect(row.getByRole('button', { name: 'رجّعه' })).toBeVisible();

  await page.getByRole('link', { name: 'مستعمل' }).click();
  await expect(page).toHaveURL(/kind=used-items/);
  await expect(page.getByText(`سبب الرفض: ${rejectedUsedItem.rejection_reason}`)).toBeVisible();
  await expectAccessible(page);

  await page.getByRole('link', { name: 'أماكن' }).click();
  await expect(page.getByRole('link', { name: 'أضف أول إعلان' })).toHaveAttribute('href', '/add');
});

test('a place nobody owns offers "this is my place", and the claim shows in its tab', async ({ page }) => {
  await publisher(page);
  await page.goto(`/places/${claimablePlace.id}`);
  await page.getByRole('link', { name: 'ده محلك؟ اطلب إنه يبقى بتاعك' }).click();

  await expect(page.getByRole('heading', { level: 1, name: 'ده محلي' })).toBeVisible();
  await page.getByRole('textbox', { name: 'إنت مين بالنسبة للمكان؟' }).fill('أنا صاحب الصيدلية ومعايا السجل التجاري.');
  await page
    .getByLabel('صور الإثبات (من 1 لـ 3)', { exact: true })
    .setInputFiles({ name: 'sign.png', mimeType: 'image/png', buffer: png });
  await expectAccessible(page);
  await page.getByRole('button', { name: 'ابعت الطلب' }).click();

  await expect(page).toHaveURL(/kind=place-claims/);
  await expect(
    page.getByRole('listitem').filter({ hasText: claimablePlace.name }).getByText('قيد المراجعة'),
  ).toBeVisible();
});
