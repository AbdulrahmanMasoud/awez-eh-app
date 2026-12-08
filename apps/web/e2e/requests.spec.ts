import { type Page, expect, test } from '@playwright/test';

import { appConfig } from '../src/config';
import { phone } from '../src/test/fixtures';
import { closedRequest, feedRequest, matchedRequest, myRequest, replyToMine } from '../src/test/request-fixtures';
import { apiControl, expectAccessible, resetApi, signIn } from './support';

test.beforeEach(() => resetApi());
test.afterAll(() => resetApi());

/** A signed-in account with a confirmed number: it may write requests and replies. */
async function resident(page: Page): Promise<void> {
  await signIn(page.context());
  await apiControl({ account: { needs_phone: false, phone: phone.confirmed } });
}

test('a guest is told what requests are, and asked to sign in', async ({ page }) => {
  await page.goto('/requests');

  await expect(page.getByRole('heading', { name: 'اكتب اللي محتاجه والناس المناسبة ترد عليك' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'سجّل دخولك عشان تشوف الطلبات' })).toHaveAttribute(
    'href',
    '/sign-in?next=%2Frequests%3Ftab%3Dopen',
  );
  await expectAccessible(page);

  await page.getByRole('link', { name: 'طلب جديد' }).click();
  await expect(page).toHaveURL(/\/sign-in\?next=%2Frequests%2Fnew/);
});

test('the tabs: the feed with its filters, for me, mine and replied', async ({ page }) => {
  await resident(page);
  await page.goto('/requests');

  await expect(page.getByRole('link', { name: 'الناس عاوزة إيه' })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByText(feedRequest.body)).toBeVisible();
  await expect(page.getByText(closedRequest.body)).toHaveCount(0);
  await expectAccessible(page);

  await page.getByRole('searchbox', { name: 'دوّر في الطلبات' }).fill('غس');
  await page.getByRole('button', { name: 'دوّر', exact: true }).click();
  await expect(page).toHaveURL(/q=%D8%BA%D8%B3/);
  await expect(page.getByText('اكتب كلمة من 3 حروف على الأقل.')).toBeVisible();

  await page.getByRole('link', { name: 'ليك' }).click();
  await expect(page).toHaveURL(/tab=for-me/);
  await expect(page.getByText(matchedRequest.body)).toBeVisible();
  await expect(page.getByText('جديد', { exact: true })).toBeVisible();

  await page.getByRole('link', { name: 'طلباتي' }).click();
  await expect(page.getByText(myRequest.body)).toBeVisible();
  await expect(page.getByText('شوف الردود')).toBeVisible();
  await expectAccessible(page);
});

test('a request is written, refused for a number first, and opens on its page', async ({ page }) => {
  await resident(page);
  await page.goto('/requests/new');

  await expect(page.getByRole('heading', { level: 1, name: 'عاوز إيه؟' })).toBeVisible();
  await page.getByRole('button', { name: 'مستعمل', exact: true }).click();
  await page.getByRole('textbox', { name: 'طلبك بالتفصيل' }).fill('عاوز غسالة مستعملة، كلمني على 01012345678');
  await page.getByRole('group', { name: 'المنطقة' }).getByRole('button').first().click();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'انشر طلبي' }).click();

  await expect(page.getByText('متكتبش رقم تليفون أو لينك: التواصل بيكون من خلال الردود.').last()).toBeVisible();

  await page.getByRole('textbox', { name: 'طلبك بالتفصيل' }).fill('عاوز غسالة مستعملة 7 كيلو بحالة كويسة');
  await page.getByRole('textbox', { name: 'الميزانية (اختياري)' }).fill('4000');
  await page.getByRole('button', { name: 'انشر طلبي' }).click();

  await expect(page).toHaveURL(/\/requests\/01a21316-/);
  await expect(page.getByText('عاوز غسالة مستعملة 7 كيلو بحالة كويسة')).toBeVisible();
  await expect(page.getByText('لسه مفيش ردود. هنبعتلك إشعار أول ما حد يرد.')).toBeVisible();
  await expectAccessible(page);
});

test('its owner reads the replies and closes the request', async ({ page }) => {
  await resident(page);
  await page.goto(`/requests/${myRequest.id}`);

  await expect(page.getByRole('heading', { name: 'الردود (1)' })).toBeVisible();
  await expect(page.getByText(replyToMine.body)).toBeVisible();
  await expect(page.getByRole('link', { name: /شوف البروفايل/ })).toBeVisible();
  await expectAccessible(page);

  await page.getByRole('button', { name: 'اقفل الطلب' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'اقفله' }).click();
  await expect(page.getByText('مقفول', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'اقفل الطلب' })).toHaveCount(0);
});

test('a reader replies with a price and edits the reply', async ({ page }) => {
  await resident(page);
  await page.goto(`/requests/${feedRequest.id}`);

  await page.getByRole('textbox', { name: 'ردك' }).fill('عندي غسالة توشيبا 7 كيلو بحالة ممتازة');
  await page.getByRole('textbox', { name: 'سعرك (اختياري)' }).fill('3500');
  await expectAccessible(page);
  await page.getByRole('button', { name: 'ابعت الرد' }).click();

  await expect(page.getByRole('button', { name: 'عدّل ردك' })).toBeVisible();
  await expect(page.getByText('3,500 ج.م')).toBeVisible();

  await page.getByRole('button', { name: 'عدّل ردك' }).click();
  await page.getByRole('textbox', { name: 'ردك' }).fill('عندي غسالة توشيبا 7 كيلو، أقدر أوصلها');
  await page.getByRole('button', { name: 'احفظ الرد' }).click();
  await expect(page.getByText('عندي غسالة توشيبا 7 كيلو، أقدر أوصلها')).toBeVisible();

  await page.goto('/requests?tab=replied');
  await expect(page.getByText(feedRequest.body)).toBeVisible();
  await expect(page.getByText('شوف ردك')).toBeVisible();
  // A closed request the account replied to: its status and the reply, and no link to a page the API refuses.
  await expect(page.getByRole('article').filter({ hasText: closedRequest.body }).getByText('مقفول')).toBeVisible();
});

test('the account screen and the add screen lead to the requests', async ({ page }) => {
  await resident(page);
  await page.goto('/me');
  await expect(page.getByRole('link', { name: 'طلباتي' })).toHaveAttribute('href', '/requests?tab=mine');

  await page.goto('/add');
  await expect(page.getByRole('link', { name: /اكتب طلبك/ })).toHaveAttribute('href', '/requests/new');
});

test('the requests in English, left to right', async ({ page }) => {
  await resident(page);
  await page.context().addCookies([{ name: appConfig.localeCookie, value: 'en', url: 'http://localhost:3021' }]);
  await page.goto('/requests?tab=mine');

  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(page.getByRole('heading', { level: 1, name: 'Requests' })).toBeVisible();
  await expect(page.getByText('See the replies')).toBeVisible();
  await expectAccessible(page);
});
