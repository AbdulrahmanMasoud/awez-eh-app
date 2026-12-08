/**
 * Every environment value the app reads, in one place (CLAUDE.md, Next.js practices).
 * `NEXT_PUBLIC_*` values reach the browser, so only what is safe to publish gets that prefix.
 */

/** Names and paths both sides of the app agree on. Nothing here is secret. */
export const appConfig = {
  /** The httpOnly cookie that holds the Sanctum token. Browser JavaScript never reads it. */
  sessionCookie: 'awez_session',
  /** The language the resident chose. */
  localeCookie: 'awez_locale',
  /** Where the browser asks for `/api/v1/...`. */
  proxyPrefix: '/api/proxy',
  /** How long a session or a language choice is kept, in seconds. */
  sessionMaxAge: 60 * 60 * 24 * 180,
  localeMaxAge: 60 * 60 * 24 * 365,
} as const;

/**
 * Values the browser may read. The map's tiles come from OpenFreeMap (the backend's ADR 0005):
 * free, no key; another provider is this one setting.
 */
export const publicConfig = {
  mapStyleUrl: process.env.NEXT_PUBLIC_MAP_STYLE_URL ?? 'https://tiles.openfreemap.org/styles/liberty',
  /** Sadat City's centre, where a map with nothing on it opens. */
  cityCenter: { lat: 30.3705, lng: 30.5085 },
} as const;

export interface ServerConfig {
  /** The API's origin, with no trailing slash. */
  readonly apiUrl: string;
  /** Whether `fake:<email>` sign-in is offered. Never in production, whatever the switch says. */
  readonly fakeSignIn: boolean;
  /**
   * The Google OAuth client id of the website, one of the ids the API accepts
   * (`AWEZ_GOOGLE_CLIENT_IDS` there). Public by nature; empty switches the Google button off.
   */
  readonly googleClientId: string;
  /** The site's own public origin, for canonical addresses and Open Graph links. */
  readonly siteUrl: string;
  /** Web push: what the browser needs to ask Firebase for a token. Public by nature. */
  readonly push: PushConfig;
}

/** The Firebase web app's public settings (Firebase console, project settings, "Web app"). */
export interface FirebaseWebConfig {
  readonly apiKey: string;
  readonly projectId: string;
  readonly appId: string;
  readonly senderId: string;
  /** Cloud Messaging, "Web Push certificates": the key pair's public key. */
  readonly vapidKey: string;
}

/**
 * `firebase` when every Firebase value is set; otherwise `fake` when `AWEZ_PUSH_FAKE=true` (a
 * made-up token, for local work and the end-to-end suite, which runs a production build: a fake
 * token only makes the API's sends to this device fail, so it is allowed there, and the release
 * checklist leaves it unset); otherwise `off`, and no screen offers push.
 */
export type PushConfig =
  | { readonly mode: 'off' }
  | { readonly mode: 'fake' }
  | { readonly mode: 'firebase'; readonly firebase: FirebaseWebConfig };

function pushConfigOf(env: Readonly<Record<string, string | undefined>>): PushConfig {
  const value = (name: string) => (env[name] ?? '').trim();
  const firebase = {
    apiKey: value('AWEZ_FIREBASE_API_KEY'),
    projectId: value('AWEZ_FIREBASE_PROJECT_ID'),
    appId: value('AWEZ_FIREBASE_APP_ID'),
    senderId: value('AWEZ_FIREBASE_SENDER_ID'),
    vapidKey: value('AWEZ_FIREBASE_VAPID_KEY'),
  };

  if (Object.values(firebase).every((part) => part !== '')) {
    return { mode: 'firebase', firebase };
  }

  return env.AWEZ_PUSH_FAKE === 'true' ? { mode: 'fake' } : { mode: 'off' };
}

/** Read at each call on the server: the image is built once and configured where it runs. */
export function serverConfig(env: Readonly<Record<string, string | undefined>> = process.env): ServerConfig {
  return {
    apiUrl: (env.AWEZ_API_URL ?? 'http://localhost:8020').replace(/\/+$/, ''),
    fakeSignIn: env.NODE_ENV !== 'production' && env.AWEZ_FAKE_SIGN_IN === 'true',
    googleClientId: (env.AWEZ_GOOGLE_CLIENT_ID ?? '').trim(),
    siteUrl: (env.AWEZ_SITE_URL ?? 'http://localhost:3020').replace(/\/+$/, ''),
    push: pushConfigOf(env),
  };
}
