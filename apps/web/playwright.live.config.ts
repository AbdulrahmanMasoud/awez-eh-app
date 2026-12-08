import { defineConfig, devices } from '@playwright/test';

/**
 * The smaller suite against the real backend (`pnpm e2e:live`): the awez-eh API must be up on
 * localhost:8020 with its fake sign-in driver, and apps/web/.env.local must turn the local
 * sign-in on. Not run in CI: there is no backend there.
 */
export default defineConfig({
  testDir: './e2e/live',
  workers: 1,
  reporter: 'list',
  use: { baseURL: 'http://localhost:3020', trace: 'retain-on-failure', locale: 'ar-EG', timezoneId: 'Africa/Cairo' },
  projects: [
    { name: 'phone', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } } },
    {
      name: 'desktop',
      testMatch: /(account|browse|publish|requests|bookings|notifications)\.spec\.ts/,
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
  ],
  webServer: { command: 'pnpm dev', url: 'http://localhost:3020', reuseExistingServer: true },
});
