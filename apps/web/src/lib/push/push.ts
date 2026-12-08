import type { PushConfig } from '@/config';

/*
 * Web push on this device (BUILD_PLAN W7). The API keeps one push token per signed-in device
 * (`PUT /me/device-token`, removed at sign-out); this file asks the browser for one and remembers,
 * per account, that it was handed over and when, so it is handed over again once a day (a token
 * can change) or after signing in again. A push token is not a secret of the account: it only
 * lets Firebase reach this browser.
 */

/** What the browser allows: no push at all, not asked yet, allowed, or refused. */
export type PushPermission = 'unsupported' | 'default' | 'granted' | 'denied';

export function pushPermission(config: PushConfig): PushPermission {
  if (config.mode === 'off' || typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }

  // Real push needs the service worker and the Push API (on an iPhone, only once installed).
  if (config.mode === 'firebase' && !('serviceWorker' in navigator && 'PushManager' in window)) {
    return 'unsupported';
  }

  return Notification.permission;
}

const recordKey = 'awez.push';
const laterKey = 'awez.push.later';
const day = 24 * 60 * 60 * 1000;
/** "Not now" keeps the card away this long. */
export const laterFor = 14 * day;

export interface PushRecord {
  readonly account: string;
  readonly token: string;
  /** When the API last took it, in milliseconds. */
  readonly savedAt: number;
}

function read<T>(key: string): T | null {
  try {
    const value = window.localStorage.getItem(key);

    return value === null ? null : (JSON.parse(value) as T);
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // A full or blocked storage only means asking again later.
  }
}

/** The token this device handed over for the account, if it did. */
export function savedPush(account: string): PushRecord | null {
  const record = read<PushRecord>(recordKey);

  return record?.account === account ? record : null;
}

export function rememberPush(record: PushRecord): void {
  write(recordKey, record);
}

/** At sign-out and account deletion: the API drops the token with the session. */
export function forgetPush(): void {
  try {
    window.localStorage.removeItem(recordKey);
  } catch {
    // Nothing kept.
  }
}

/** Handed over more than a day ago, or never: hand it over again. */
export function needsSaving(record: PushRecord | null, now: number): boolean {
  return record === null || now - record.savedAt > day;
}

export function putOffPrompt(now: number): void {
  write(laterKey, now);
}

/** Whether "not now" was chosen in the last fourteen days. */
export function promptPutOff(now: number): boolean {
  const at = read<number>(laterKey);

  return typeof at === 'number' && now - at < laterFor;
}

/**
 * A push token for this browser. Fake: the one handed over before, or a new made-up one.
 * Firebase: asked of Firebase for our own service worker, whose `push` handler shows the
 * notification; the Firebase code is loaded only now, on this one action.
 */
export async function pushToken(config: PushConfig, previous: string | null): Promise<string> {
  if (config.mode === 'fake') {
    return previous ?? `fake-web-${crypto.randomUUID()}`;
  }

  if (config.mode !== 'firebase') {
    throw new Error('push is off');
  }

  const [{ initializeApp, getApps }, { getMessaging, getToken }] = await Promise.all([
    import('firebase/app'),
    import('firebase/messaging'),
  ]);
  const { apiKey, projectId, appId, senderId, vapidKey } = config.firebase;
  const app = getApps()[0] ?? initializeApp({ apiKey, projectId, appId, messagingSenderId: senderId });

  return getToken(getMessaging(app), {
    vapidKey,
    serviceWorkerRegistration: await navigator.serviceWorker.ready,
  });
}
