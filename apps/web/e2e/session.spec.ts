import { expect, test } from '@playwright/test';

import { appConfig } from '../src/config';
import { knownToken } from '../src/test/handlers';
import { expectAccessible, resetApi, signIn } from './support';

test.beforeEach(() => resetApi());

test('a guest sees the sign-in prompt, and no local sign-in in a production build', async ({ page, request }) => {
  await page.goto('/me');

  await expect(page.getByRole('heading', { name: 'سجّل دخولك' })).toBeVisible();
  await expect(page.getByRole('textbox')).toHaveCount(0);
  await expectAccessible(page);

  const fake = await request.post('/api/auth/fake', { data: { email: 'mona@example.com' } });

  expect(fake.status()).toBe(404);
});

test('a signed-in resident sees their account; the token never reaches the page', async ({ page, context }) => {
  await signIn(context);

  const bodies: string[] = [];

  page.on('response', async (response) => {
    if (new URL(response.url()).pathname.startsWith('/api/')) {
      bodies.push(await response.text().catch(() => ''));
    }
  });

  await page.goto('/me');
  await expect(page.getByText('منى السيد')).toBeVisible();

  const me = await page.evaluate(async () => (await fetch('/api/proxy/v1/me')).json());

  expect(me.data.name).toBe('منى السيد');

  // Not in a readable cookie, not in storage, not in anything the server answered.
  const readable = await page.evaluate(
    () => `${document.cookie} ${JSON.stringify(localStorage)} ${JSON.stringify(sessionStorage)}`,
  );

  expect(readable).not.toContain(knownToken);
  expect(bodies.join('\n')).not.toContain(knownToken);
  expect(bodies.length).toBeGreaterThan(0);

  const cookie = (await context.cookies()).find(({ name }) => name === appConfig.sessionCookie);

  expect(cookie).toMatchObject({ httpOnly: true, sameSite: 'Lax' });
});

test('signing out clears the session', async ({ page, context }) => {
  await signIn(context);
  await page.goto('/me');
  await page.getByRole('button', { name: 'تسجيل الخروج' }).click();

  await expect(page.getByRole('heading', { name: 'سجّل دخولك' })).toBeVisible();
  expect((await context.cookies()).some(({ name }) => name === appConfig.sessionCookie)).toBe(false);
});

test('a token the API no longer knows is dropped', async ({ page, context }) => {
  await context.addCookies([
    { name: appConfig.sessionCookie, value: 'stale-token', url: 'http://localhost:3021', httpOnly: true },
  ]);
  await page.goto('/me');

  await expect(page.getByRole('heading', { name: 'سجّل دخولك' })).toBeVisible();
  expect((await context.cookies()).some(({ name }) => name === appConfig.sessionCookie)).toBe(false);
});

test('the proxy reaches only /api/v1, and never the sign-in endpoints', async ({ request }) => {
  for (const path of [
    '/api/proxy/v2/me',
    '/api/proxy/admin',
    '/api/proxy/v1/auth/google',
    '/api/proxy/v1/%2e%2e/admin',
  ]) {
    const response = await request.post(path, { data: {} });

    expect(response.status(), path).toBe(404);
    expect((await response.json()).code, path).toBe('not_found');
  }
});

test('choosing English turns the page left-to-right, and the choice is kept', async ({ page }) => {
  await page.goto('/me');
  await page.getByRole('button', { name: 'English' }).click();

  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(page.getByRole('heading', { level: 1, name: 'Account' })).toBeVisible();

  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('What do you need today?');
  // The streamed pill replaces its placeholder: for a moment both are in the document.
  await expect(page.getByLabel('City: Sadat City')).toHaveCount(1);
  await expect(page.getByLabel('City: Sadat City')).toBeVisible();
  await expectAccessible(page);

  await page.goto('/me');
  await page.getByRole('button', { name: 'العربية' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
});
