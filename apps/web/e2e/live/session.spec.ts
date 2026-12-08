import { expect, test } from '@playwright/test';

import { appConfig } from '../../src/config';

test('the real API: local sign-in, the account, the proxied call and sign-out', async ({ page, context }) => {
  const bodies: string[] = [];

  page.on('response', async (response) => {
    if (new URL(response.url()).pathname.startsWith('/api/')) {
      bodies.push(await response.text().catch(() => ''));
    }
  });

  await page.goto('/');
  await expect(page.getByLabel('المدينة: مدينة السادات')).toBeVisible();

  await page.goto('/sign-in?next=/me');
  await page.getByRole('textbox', { name: 'البريد الإلكتروني' }).fill('web-live-check@example.com');
  await page.getByRole('button', { name: 'دخول' }).click();
  // A first run lands in the onboarding or the phone confirmation; the account is one step away.
  await page.waitForURL((url) => url.pathname !== '/sign-in');
  await page.goto('/me');
  await expect(page.getByRole('button', { name: 'تسجيل الخروج' })).toBeVisible();

  const cookie = (await context.cookies()).find(({ name }) => name === appConfig.sessionCookie);

  expect(cookie).toMatchObject({ httpOnly: true, sameSite: 'Lax' });

  const token = cookie?.value ?? '';

  expect(token.length).toBeGreaterThan(20);

  const me = await page.evaluate(async () => {
    const response = await fetch('/api/proxy/v1/me');

    return { status: response.status, body: await response.json() };
  });

  expect(me.status).toBe(200);
  expect(me.body.data.email).toBe('web-live-check@example.com');

  // The token is in the httpOnly cookie and nowhere a script can read.
  const readable = await page.evaluate(
    () => `${document.cookie} ${JSON.stringify(localStorage)} ${JSON.stringify(sessionStorage)}`,
  );

  expect(readable).not.toContain(token);
  expect(bodies.join('\n')).not.toContain(token);

  await page.getByRole('button', { name: 'تسجيل الخروج' }).click();
  await expect(page.getByRole('heading', { name: 'سجّل دخولك' })).toBeVisible();
  expect((await context.cookies()).some(({ name }) => name === appConfig.sessionCookie)).toBe(false);

  const after = await page.evaluate(async () => (await fetch('/api/proxy/v1/me')).status);

  expect(after).toBe(401);
});
