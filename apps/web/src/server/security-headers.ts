/*
 * The site's security headers (BUILD_PLAN W8). The content security policy carries a fresh nonce
 * per request (`src/proxy.ts`): Next.js puts it on its own scripts, and `'strict-dynamic'` lets
 * them load what they load (the page's chunks, Google Identity Services on the sign-in screen).
 * No other site's script runs; Firebase's messaging code is bundled with ours.
 */

const google = 'https://accounts.google.com/gsi/';
/** Where Firebase's messaging asks for and registers a push token. */
const firebase = ['https://firebaseinstallations.googleapis.com', 'https://fcmregistrations.googleapis.com'];

export interface PolicyInputs {
  /** Base64, unique to this request. */
  readonly nonce: string;
  /** The site's own public address: https turns on `upgrade-insecure-requests`. */
  readonly siteUrl: string;
  /** The API's origin: photos are served from it unless media origins say otherwise. */
  readonly apiUrl: string;
  readonly mediaOrigins: readonly string[];
  /** The map's style: its origin serves the tiles, glyphs and sprites. */
  readonly mapStyleUrl: string;
  /** `next dev`: React reads its error stacks with `eval` there. */
  readonly development: boolean;
}

function originOf(value: string): string | null {
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

function isHttps(siteUrl: string): boolean {
  return siteUrl.startsWith('https://');
}

function unique(values: readonly (string | null)[]): string[] {
  return [...new Set(values.filter((value): value is string => value !== null))];
}

export function contentSecurityPolicy(inputs: PolicyInputs): string {
  const directives: [string, ...string[]][] = [
    ['default-src', "'self'"],
    [
      'script-src',
      "'self'",
      `'nonce-${inputs.nonce}'`,
      "'strict-dynamic'",
      ...(inputs.development ? ["'unsafe-eval'"] : []),
    ],
    // React's style attributes, the map and Google's button set inline styles.
    ['style-src', "'self'", "'unsafe-inline'", `${google}style`],
    ['img-src', "'self'", 'data:', 'blob:', ...unique([originOf(inputs.apiUrl), ...inputs.mediaOrigins])],
    ['font-src', "'self'", 'data:'],
    ['connect-src', "'self'", google, ...firebase, ...unique([originOf(inputs.mapStyleUrl)])],
    ['frame-src', google],
    // The map draws in a worker made from a blob.
    ['worker-src', "'self'", 'blob:'],
    ['manifest-src', "'self'"],
    ['object-src', "'none'"],
    ['base-uri', "'self'"],
    ['form-action', "'self'"],
    ['frame-ancestors', "'none'"],
  ];

  if (isHttps(inputs.siteUrl)) {
    directives.push(['upgrade-insecure-requests']);
  }

  return directives.map((parts) => parts.join(' ')).join('; ');
}

/** Two years of https only, for an https site; nothing for a local http one. */
export function transportSecurity(siteUrl: string): string | null {
  return isHttps(siteUrl) ? 'max-age=63072000; includeSubDomains' : null;
}

/** On every response, static files included (`next.config.ts`). */
export const securityHeaders: readonly { key: string; value: string }[] = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  // Google's sign-in popup talks back to the page that opened it.
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups' },
  {
    key: 'Permissions-Policy',
    value:
      'geolocation=(self), camera=(), microphone=(), payment=(), usb=(), serial=(), bluetooth=(), browsing-topics=()',
  },
];
