import { defineConfig, devices } from '@playwright/test';

const appPort = 3021;
const apiPort = 8099;

/**
 * The flows, against a production build (`pnpm build` first) whose API is the stand-in of
 * e2e/mock-api.ts. One worker: the tests change how the stand-in answers.
 */
export default defineConfig({
  testDir: './e2e',
  testMatch: '*.spec.ts',
  testIgnore: 'live/**',
  workers: 1,
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${appPort}`,
    trace: 'retain-on-failure',
    locale: 'ar-EG',
    timezoneId: 'Africa/Cairo',
  },
  projects: [
    { name: 'phone', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } } },
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
      testMatch: [
        'home.spec.ts',
        'account.spec.ts',
        'browse.spec.ts',
        'publish.spec.ts',
        'requests.spec.ts',
        'bookings.spec.ts',
        'notifications.spec.ts',
        'sign-in.spec.ts',
      ],
    },
  ],
  webServer: [
    {
      command: 'node e2e/mock-api.ts',
      url: `http://localhost:${apiPort}/api/v1/app/config`,
      env: { MOCK_API_PORT: String(apiPort) },
      reuseExistingServer: !process.env.CI,
    },
    {
      command: `pnpm exec next start --port ${appPort}`,
      url: `http://localhost:${appPort}`,
      env: {
        AWEZ_API_URL: `http://localhost:${apiPort}`,
        AWEZ_SITE_URL: `http://localhost:${appPort}`,
        AWEZ_GOOGLE_CLIENT_ID: 'e2e.apps.googleusercontent.com',
        AWEZ_PUSH_FAKE: 'true',
        // Error reports go to the stand-in, which keeps Sentry's envelopes for the security spec.
        AWEZ_SENTRY_DSN: `http://public@localhost:${apiPort}/1`,
        AWEZ_SENTRY_ENVIRONMENT: 'e2e',
      },
      reuseExistingServer: !process.env.CI,
    },
  ],
});
