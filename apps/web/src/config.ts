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
}

/** Read at each call on the server: the image is built once and configured where it runs. */
export function serverConfig(env: Readonly<Record<string, string | undefined>> = process.env): ServerConfig {
  return {
    apiUrl: (env.AWEZ_API_URL ?? 'http://localhost:8020').replace(/\/+$/, ''),
    fakeSignIn: env.NODE_ENV !== 'production' && env.AWEZ_FAKE_SIGN_IN === 'true',
    googleClientId: (env.AWEZ_GOOGLE_CLIENT_ID ?? '').trim(),
  };
}
