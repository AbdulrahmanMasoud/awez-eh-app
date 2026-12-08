import AxeBuilder from '@axe-core/playwright';
import { type BrowserContext, type Page, expect } from '@playwright/test';

import { appConfig } from '../src/config';
import { knownToken } from '../src/test/handlers';

const mockApi = 'http://localhost:8099';

/** Changes how the stand-in API answers `GET /app/config`. */
export async function apiAnswers(config: 'ok' | 'error' | 'slow'): Promise<void> {
  await fetch(`${mockApi}/__control`, { method: 'POST', body: JSON.stringify({ config }) });
}

/** Starts the stand-in API again: the account as new, the confirmation by typed code. */
export async function resetApi(): Promise<void> {
  await apiControl({ reset: true });
}

/** Changes what the stand-in API remembers (see `e2e/mock-api.ts`). */
export async function apiControl(control: Record<string, unknown>): Promise<void> {
  await fetch(`${mockApi}/__control`, { method: 'POST', body: JSON.stringify(control) });
}

/**
 * Google Identity Services, stood in for: the real script is never asked. Its button hands
 * the app `credential`, which the stand-in API reads ("new" for a first sign-in).
 */
export async function stubGoogle(page: Page, credential: string): Promise<void> {
  await page.route('https://accounts.google.com/gsi/client', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `(() => {
        let callback = () => {};
        window.google = { accounts: { id: {
          initialize: (options) => { callback = options.callback; },
          renderButton: (parent) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = 'Sign in with Google';
            button.style.cssText = 'min-height:44px;padding:0 24px;border-radius:999px;border:1px solid #747775;background:#fff;color:#1f1f1f;font:inherit';
            button.onclick = () => callback({ credential: ${JSON.stringify(credential)} });
            parent.replaceChildren(button);
          },
          cancel: () => {},
        } } };
      })();`,
    }),
  );
}

/** A signed-in browser: the cookie the sign-in route would have set, with a token the stand-in knows. */
export async function signIn(context: BrowserContext): Promise<void> {
  await context.addCookies([
    { name: appConfig.sessionCookie, value: knownToken, url: 'http://localhost:3021', httpOnly: true, sameSite: 'Lax' },
  ]);
}

/** No serious or critical accessibility violation on the page as it stands (CLAUDE.md budgets). */
export async function expectAccessible(page: Page): Promise<void> {
  // After a client-side move the new title can come a moment after the content: wait for it.
  await expect(page).toHaveTitle(/\S/);

  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  const serious = violations.filter(({ impact }) => impact === 'critical' || impact === 'serious');

  expect(serious.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target.join(' ')).join(', ')}`)).toEqual([]);
}
