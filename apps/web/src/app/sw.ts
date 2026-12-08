/// <reference lib="webworker" />
import { defaultCache } from '@serwist/next/worker';
import { NetworkOnly, type PrecacheEntry, Serwist, type SerwistGlobalConfig } from 'serwist';

import { markReadPath, notificationOf, pushMessage, targetOf } from '../lib/push/worker';

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST ?? [],
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [
    // Answers of the API and of sign-in belong to one account: never kept by the worker.
    // Showing a list's last data while offline comes with the lists themselves (task 007).
    { matcher: ({ sameOrigin, url }) => sameOrigin && url.pathname.startsWith('/api/'), handler: new NetworkOnly() },
    ...defaultCache,
  ],
  fallbacks: {
    entries: [{ url: '/offline', matcher: ({ request }) => request.destination === 'document' }],
  },
});

serwist.addEventListeners();

/** The push's JSON; nothing when it is not JSON. */
function payloadOf(event: PushEvent): unknown {
  try {
    return event.data?.json();
  } catch {
    return null;
  }
}

// Web push (BUILD_PLAN W7): our own worker shows Firebase's messages, so no second worker is
// registered for them.
self.addEventListener('push', (event) => {
  const shown = notificationOf(payloadOf(event));

  if (shown === null) {
    return;
  }

  event.waitUntil(
    Promise.all([
      self.registration.showNotification(shown.title, shown.options),
      self.clients
        .matchAll({ type: 'window' })
        .then((pages) => pages.forEach((page) => page.postMessage({ type: pushMessage }))),
    ]),
  );
});

// A tapped notification is read: marked so through the proxy (the session cookie goes with
// it), then its screen is shown in an open tab, or a new one.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const { url, id } = targetOf(event.notification.data);

  event.waitUntil(
    (async () => {
      if (id !== null) {
        await fetch(markReadPath, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify({ ids: [id] }),
        }).catch(() => undefined);
      }

      const pages = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const page = pages[0];

      if (page === undefined) {
        await self.clients.openWindow(url);

        return;
      }

      try {
        const focused = await page.focus();

        await focused.navigate(url);
        focused.postMessage({ type: pushMessage });
      } catch {
        // A tab this worker does not control cannot be sent elsewhere.
        await self.clients.openWindow(url);
      }
    })(),
  );
});
