/**
 * A stand-in for the awez-eh API, for the end-to-end suite: the app's server is pointed at it
 * (AWEZ_API_URL), and it answers from the same MSW handlers and fixtures the component tests
 * use. `POST /__control` changes how one endpoint answers, so a test can show an error state.
 *
 * Node runs this file as it is (type stripping), so its imports name their `.ts` files.
 */
import { createServer } from 'node:http';

import { getResponse, http, HttpResponse, type HttpHandler } from 'msw';

import { publishedProvider } from '../src/test/booking-fixtures.ts';
import { brokeredProperty } from '../src/test/browse-fixtures.ts';
import { errors, pixel } from '../src/test/fixtures.ts';
import { type World, apiHandlers, confirmPhone, hasKnownToken, newWorld } from '../src/test/handlers.ts';

const port = Number(process.env.MOCK_API_PORT ?? 8099);

type Mode = 'ok' | 'error' | 'slow';

const state: { config: Mode } = { config: 'ok' };

/** What the stand-in remembers. `POST /__control` with `reset` starts it again. */
let world: World = newWorld();

/**
 * Sentry's envelopes, as the app's server sends them when its DSN points here
 * (`http://public@localhost:8099/1`): `GET /__sentry` lists them, a reset forgets them.
 */
let sentryEnvelopes: string[] = [];

const overrides: HttpHandler[] = [
  http.get('*/api/v1/app/config', async () => {
    if (state.config === 'error') {
      return HttpResponse.json(errors.serverError, { status: 500 });
    }

    if (state.config === 'slow') {
      await new Promise((resolve) => setTimeout(resolve, 1500));
    }

    return undefined;
  }),
];

// Photos of the fixtures: one PNG for every size.
const png = Uint8Array.from(Buffer.from(pixel.split(',')[1] ?? '', 'base64')).buffer;
const media = http.get('*/media/:name', () =>
  HttpResponse.arrayBuffer(png, { headers: { 'Content-Type': 'image/png' } }),
);

// The backend's sitemap (at its root, not under /api/v1): one published property.
const sitemap = http.get(
  '*/sitemap.xml',
  () =>
    new HttpResponse(
      `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>http://localhost:${port}/p/${brokeredProperty.id}</loc><lastmod>2026-12-01T10:00:00Z</lastmod></url></urlset>`,
      { headers: { 'Content-Type': 'application/xml' } },
    ),
);

const handlers = [...overrides, media, sitemap, ...apiHandlers('/api/v1', hasKnownToken, () => world)];

createServer(async (incoming, outgoing) => {
  const chunks: Buffer[] = [];

  for await (const chunk of incoming) {
    chunks.push(chunk as Buffer);
  }

  const url = `http://localhost:${port}${incoming.url ?? '/'}`;
  const body = Buffer.concat(chunks);

  if (incoming.url?.startsWith('/api/1/envelope') && incoming.method === 'POST') {
    sentryEnvelopes.push(body.toString());
    outgoing.writeHead(200, { 'Content-Type': 'application/json' }).end('{}');

    return;
  }

  if (incoming.url === '/__sentry' && incoming.method === 'GET') {
    outgoing.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(sentryEnvelopes));

    return;
  }

  if (incoming.url === '/__control' && incoming.method === 'POST') {
    const control = JSON.parse(body.toString() || '{}') as {
      config?: Mode;
      reset?: boolean;
      world?: Partial<Omit<World, 'browse'>>;
      browse?: { favoritesFull?: boolean; listsFail?: boolean };
      publish?: { uploadsFail?: boolean; listsFail?: boolean };
      requests?: { listsFail?: boolean; limit?: 'too_many_open_requests' | 'too_many_new_requests' | null };
      bookings?: { listsFail?: boolean };
      notifications?: { listFails?: boolean; none?: boolean };
      /** The account has a published craftsman profile (craftsman mode). */
      publishedProvider?: boolean;
      account?: Partial<World['account']>;
      whatsappArrived?: boolean;
    };

    if (control.reset) {
      world = newWorld();
      state.config = 'ok';
      sentryEnvelopes = [];
    }

    if (control.config) {
      state.config = control.config;
    }

    Object.assign(world, control.world ?? {});
    Object.assign(world.account, control.account ?? {});
    Object.assign(world.browse, control.browse ?? {});
    Object.assign(world.publish, control.publish ?? {});
    Object.assign(world.requests, control.requests ?? {});
    Object.assign(world.bookings, control.bookings ?? {});
    world.notifications.listFails = control.notifications?.listFails ?? world.notifications.listFails;

    if (control.notifications?.none) {
      world.notifications.rows = [];
      world.notifications.older = [];
    }

    if (control.publishedProvider) {
      world.publish.provider = structuredClone(publishedProvider);
    }

    if (control.whatsappArrived) {
      confirmPhone(world);
    }

    outgoing.writeHead(204).end();

    return;
  }

  const headers = new Headers();

  for (const [name, value] of Object.entries(incoming.headers)) {
    if (typeof value === 'string') {
      headers.set(name, value);
    }
  }

  const hasBody = incoming.method !== 'GET' && incoming.method !== 'HEAD' && body.length > 0;
  const request = new Request(url, { method: incoming.method ?? 'GET', headers, ...(hasBody ? { body } : {}) });
  const response =
    (await getResponse(handlers, request)) ??
    HttpResponse.json({ message: 'Not mocked.', code: 'not_found', errors: {} }, { status: 404 });

  outgoing.writeHead(response.status, Object.fromEntries(response.headers));
  outgoing.end(Buffer.from(await response.arrayBuffer()));
}).listen(port, () => console.log(`Mock API on http://localhost:${port}`));
