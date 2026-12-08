import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

import { account } from './fixtures';
import { apiHandlers } from './handlers';

/** Whether the browser of a component test is signed in. Reset before each test. */
export const browser = { signedIn: false };

const session = () => ({
  data: { signed_in: browser.signedIn, user: browser.signedIn ? account : null, needs_phone: browser.signedIn },
});

/** What a component reaches from the browser: the proxy and the app's own routes. */
export const server = setupServer(
  ...apiHandlers('/api/proxy/v1', () => browser.signedIn),
  http.get('*/api/auth/session', () => HttpResponse.json(session())),
  http.post('*/api/auth/fake', () => {
    browser.signedIn = true;

    return HttpResponse.json(session());
  }),
  http.post('*/api/auth/sign-out', () => {
    browser.signedIn = false;

    return HttpResponse.json(session());
  }),
  http.post('*/api/locale', async ({ request }) => HttpResponse.json({ data: await request.json() })),
);
