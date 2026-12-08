/**
 * A stand-in for the awez-eh API, for the end-to-end suite: the app's server is pointed at it
 * (AWEZ_API_URL), and it answers from the same MSW handlers and fixtures the component tests
 * use. `POST /__control` changes how one endpoint answers, so a test can show an error state.
 *
 * Node runs this file as it is (type stripping), so its imports name their `.ts` files.
 */
import { createServer } from 'node:http';

import { getResponse, http, HttpResponse, type HttpHandler } from 'msw';

import { errors } from '../src/test/fixtures.ts';
import { apiHandlers, hasKnownToken } from '../src/test/handlers.ts';

const port = Number(process.env.MOCK_API_PORT ?? 8099);

type Mode = 'ok' | 'error' | 'slow';

const state: { config: Mode } = { config: 'ok' };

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

const handlers = [...overrides, ...apiHandlers('/api/v1', hasKnownToken)];

createServer(async (incoming, outgoing) => {
  const chunks: Buffer[] = [];

  for await (const chunk of incoming) {
    chunks.push(chunk as Buffer);
  }

  const url = `http://localhost:${port}${incoming.url ?? '/'}`;
  const body = Buffer.concat(chunks);

  if (incoming.url === '/__control' && incoming.method === 'POST') {
    Object.assign(state, JSON.parse(body.toString() || '{}'));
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
