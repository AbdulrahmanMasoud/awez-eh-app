import AxeBuilder from '@axe-core/playwright';
import { type BrowserContext, type Page, expect } from '@playwright/test';

import { appConfig } from '../src/config';
import { knownToken } from '../src/test/handlers';

const mockApi = 'http://localhost:8099';

/** Changes how the stand-in API answers `GET /app/config`. */
export async function apiAnswers(config: 'ok' | 'error' | 'slow'): Promise<void> {
  await fetch(`${mockApi}/__control`, { method: 'POST', body: JSON.stringify({ config }) });
}

/** A signed-in browser: the cookie the sign-in route would have set, with a token the stand-in knows. */
export async function signIn(context: BrowserContext): Promise<void> {
  await context.addCookies([
    { name: appConfig.sessionCookie, value: knownToken, url: 'http://localhost:3021', httpOnly: true, sameSite: 'Lax' },
  ]);
}

/** No serious or critical accessibility violation on the page as it stands (CLAUDE.md budgets). */
export async function expectAccessible(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  const serious = violations.filter(({ impact }) => impact === 'critical' || impact === 'serious');

  expect(serious.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target.join(' ')).join(', ')}`)).toEqual([]);
}
