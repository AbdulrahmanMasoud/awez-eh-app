import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type * as Reporter from './report-error';

/** A new copy of the module, so its per-page count starts again. */
async function freshReporter(): Promise<typeof Reporter> {
  vi.resetModules();

  return import('./report-error');
}

describe("a page's uncaught error", () => {
  const beacon = vi.fn((_url: string, _body: Blob) => true);

  beforeEach(() => {
    beacon.mockClear();
    vi.stubGlobal('navigator', { ...navigator, sendBeacon: beacon });
    window.history.replaceState(null, '', '/search?q=01012345678');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    delete document.documentElement.dataset.reportErrors;
  });

  it('is not sent when the server keeps no reports', async () => {
    const { reportError } = await freshReporter();

    reportError('error', new Error('x'));
    expect(beacon).not.toHaveBeenCalled();
  });

  it('goes to the site with its kind, message, stack and the path without its query', async () => {
    document.documentElement.dataset.reportErrors = 'on';
    const { reportError } = await freshReporter();
    const error = new Error('x is undefined');

    reportError('rejection', error);

    expect(beacon).toHaveBeenCalledOnce();

    const [url, body] = beacon.mock.calls[0] ?? [];

    expect(url).toBe('/api/errors');
    expect(JSON.parse(await (body as Blob).text())).toEqual({
      kind: 'rejection',
      message: 'x is undefined',
      stack: error.stack,
      path: '/search',
    });
  });

  it('is sent five times at most in one page load', async () => {
    document.documentElement.dataset.reportErrors = 'on';
    const { reportError } = await freshReporter();

    for (let index = 0; index < 8; index += 1) {
      reportError('error', 'a thrown string');
    }

    expect(beacon).toHaveBeenCalledTimes(5);
  });
});
