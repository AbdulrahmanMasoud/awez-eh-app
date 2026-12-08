import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

import { errors } from './fixtures';
import { type World, apiHandlers, newWorld } from './handlers';
import { unreadOf } from './notification-handlers';

/** The browser of a component test: whether it is signed in, and what the mocked API remembers. */
export const browser: { signedIn: boolean; world: World } = { signedIn: false, world: newWorld() };

/** Run before each test: nobody signed in, the API as new. */
export function resetBrowser(): void {
  browser.signedIn = false;
  browser.world = newWorld();
}

const session = (created = false) => {
  const signedIn = browser.signedIn && !browser.world.deleted;

  return {
    data: {
      signed_in: signedIn,
      user: signedIn ? { ...browser.world.account, unread_notifications: unreadOf(browser.world.notifications) } : null,
      needs_phone: signedIn ? (browser.world.account.needs_phone ?? false) : false,
      ...(created ? { created } : {}),
    },
  };
};

const signIn = (created = false) => {
  browser.signedIn = true;
  browser.world.deleted = false;

  return HttpResponse.json(session(created));
};

/** What a component reaches from the browser: the proxy and the app's own routes. */
export const server = setupServer(
  ...apiHandlers(
    '/api/proxy/v1',
    () => browser.signedIn,
    () => browser.world,
  ),
  http.get('*/api/auth/session', () => HttpResponse.json(session())),
  http.post('*/api/auth/fake', () => signIn()),
  http.post('*/api/auth/google', async ({ request }) => {
    const { credential } = (await request.json()) as { credential: string };

    return credential.includes('invalid')
      ? HttpResponse.json(errors.invalidToken, { status: 401 })
      : signIn(credential.includes('new'));
  }),
  http.post('*/api/auth/sign-out', () => {
    browser.signedIn = false;

    return HttpResponse.json(session());
  }),
  http.post('*/api/auth/delete-account', () => {
    if (browser.world.account.name === 'مدير النظام') {
      return HttpResponse.json(errors.lastSuperAdmin, { status: 409 });
    }

    browser.world.deleted = true;

    return HttpResponse.json(session());
  }),
  http.post('*/api/locale', async ({ request }) => HttpResponse.json({ data: await request.json() })),
);
