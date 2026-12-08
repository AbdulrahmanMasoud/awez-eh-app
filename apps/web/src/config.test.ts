import { describe, expect, it } from 'vitest';

import { serverConfig } from './config';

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
