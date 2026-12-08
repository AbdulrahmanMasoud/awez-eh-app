import { describe, expect, it } from 'vitest';

import { productionProblems, serverConfig } from './config';

const firebase = {
  AWEZ_FIREBASE_API_KEY: 'test-api-key',
  AWEZ_FIREBASE_PROJECT_ID: 'awez-test',
  AWEZ_FIREBASE_APP_ID: '1:123:web:abc',
  AWEZ_FIREBASE_SENDER_ID: '123',
  AWEZ_FIREBASE_VAPID_KEY: 'test-vapid-key',
};

describe('the push setting', () => {
  it('is off with nothing set', () => {
    expect(serverConfig({}).push).toEqual({ mode: 'off' });
  });

  it('uses Firebase once every value is set, and not before', () => {
    expect(serverConfig({ ...firebase, NODE_ENV: 'production' }).push).toEqual({
      mode: 'firebase',
      firebase: {
        apiKey: 'test-api-key',
        projectId: 'awez-test',
        appId: '1:123:web:abc',
        senderId: '123',
        vapidKey: 'test-vapid-key',
      },
    });
    expect(serverConfig({ ...firebase, AWEZ_FIREBASE_VAPID_KEY: ' ' }).push).toEqual({ mode: 'off' });
  });

  it('fakes a token when asked and Firebase is not set', () => {
    expect(serverConfig({ AWEZ_PUSH_FAKE: 'true' }).push).toEqual({ mode: 'fake' });
    expect(serverConfig({ ...firebase, AWEZ_PUSH_FAKE: 'true' }).push.mode).toBe('firebase');
  });
});

describe('where photos come from', () => {
  it('is the API alone by default', () => {
    expect(serverConfig({}).mediaOrigins).toEqual([]);
  });

  it('takes the origins listed, and nothing that is not one', () => {
    expect(
      serverConfig({ AWEZ_MEDIA_ORIGINS: ' https://media.awez.example/ , https://pub-1.r2.dev/photos, nope,ftp://x' })
        .mediaOrigins,
    ).toEqual(['https://media.awez.example', 'https://pub-1.r2.dev']);
  });
});

describe('error reports', () => {
  it('are off without a DSN', () => {
    expect(serverConfig({}).sentry).toBeNull();
    expect(serverConfig({ AWEZ_SENTRY_DSN: '  ' }).sentry).toBeNull();
  });

  it('go to the DSN given, named after the environment', () => {
    expect(serverConfig({ AWEZ_SENTRY_DSN: 'https://key@o1.ingest.sentry.io/2' }).sentry).toEqual({
      dsn: 'https://key@o1.ingest.sentry.io/2',
      environment: 'production',
    });
    expect(
      serverConfig({ AWEZ_SENTRY_DSN: 'https://key@o1.ingest.sentry.io/2', AWEZ_SENTRY_ENVIRONMENT: 'staging' }).sentry
        ?.environment,
    ).toBe('staging');
  });
});

describe('the production start-up check', () => {
  it('asks nothing outside production', () => {
    expect(productionProblems({})).toEqual([]);
  });

  it('names what production lacks instead of falling back to localhost', () => {
    expect(productionProblems({ NODE_ENV: 'production' })).toEqual([
      'AWEZ_API_URL is not set: the address of the awez-eh API.',
      'AWEZ_SITE_URL is not set: the public address of this site.',
    ]);
    expect(
      productionProblems({ NODE_ENV: 'production', AWEZ_API_URL: 'https://api.x', AWEZ_SITE_URL: 'https://x' }),
    ).toEqual([]);
  });

  it('refuses an address that is not one', () => {
    expect(productionProblems({ NODE_ENV: 'production', AWEZ_API_URL: 'api.x', AWEZ_SITE_URL: 'https://x' })).toEqual([
      'AWEZ_API_URL is not an http(s) address: api.x',
    ]);
  });
});
