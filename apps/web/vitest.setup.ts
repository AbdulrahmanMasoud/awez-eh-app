import '@testing-library/jest-dom/vitest';

import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, vi } from 'vitest';

import { browser, server } from './src/test/server';

// A browser resolves `/api/...` against the page; Node's fetch does not.
const platformFetch = globalThis.fetch;

if (typeof window !== 'undefined') {
  globalThis.fetch = (input, init) =>
    platformFetch(
      typeof input === 'string' && input.startsWith('/') ? new URL(input, window.location.origin) : input,
      init,
    );
}

export const router = { refresh: vi.fn(), push: vi.fn(), replace: vi.fn() };
export const navigation = { pathname: '/' };

vi.mock('next/navigation', () => ({
  usePathname: () => navigation.pathname,
  useRouter: () => router,
}));

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));

afterEach(() => {
  cleanup();
  server.resetHandlers();
  browser.signedIn = false;
  navigation.pathname = '/';
  vi.clearAllMocks();
});

afterAll(() => server.close());
