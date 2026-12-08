/*
 * What leaves the server in an error report (BUILD_PLAN W8, CLAUDE.md rule 7: never log phone
 * numbers, tokens or codes). Sentry's own settings already send no personal data; this is the
 * second lock, on every event, whatever the code that threw put in its message.
 */

const patterns: readonly [RegExp, string][] = [
  [/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[email]'],
  // A Sanctum token: its id, a bar, then the secret.
  [/\b\d+\|[A-Za-z0-9]{20,}\b/g, '[token]'],
  // Any long run of letters and digits together: tokens, keys, push tokens.
  [/\b(?=[A-Za-z_-]*\d)(?=[\d_-]*[A-Za-z])[A-Za-z0-9_-]{24,}\b/g, '[token]'],
  // Phone numbers: 10 to 15 digits, with spaces or dashes between, after an optional + or 00.
  [/(?:\+|\b)\d(?:[\s-]?\d){9,14}\b/g, '[phone]'],
  // A code standing alone (not a line or column number of a stack, not part of a version).
  [/(?<![\w:./-])\d{4,8}(?![\w:./-])/g, '[number]'],
];

export function scrubText(text: string): string {
  return patterns.reduce((scrubbed, [pattern, replacement]) => scrubbed.replace(pattern, replacement), text);
}

function scrubDeep(value: unknown): unknown {
  if (typeof value === 'string') {
    return scrubText(value);
  }

  if (Array.isArray(value)) {
    return value.map(scrubDeep);
  }

  if (typeof value === 'object' && value !== null) {
    return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, scrubDeep(inner)]));
  }

  return value;
}

/** The parts of a Sentry event this touches; the rest passes as it is. */
export interface ScrubbableEvent {
  message?: string | undefined;
  user?: unknown;
  breadcrumbs?: unknown;
  request?: { url?: string | undefined; headers?: Record<string, string> | undefined } | undefined;
  exception?: { values?: { value?: string | undefined }[] | undefined } | undefined;
  extra?: Record<string, unknown> | undefined;
  contexts?: Record<string, unknown> | undefined;
  tags?: Record<string, unknown> | undefined;
}

function withoutQuery(url: string): string {
  return url.replace(/[?#].*$/, '');
}

/** Sentry's `beforeSend`: no user, no cookies or headers but the browser, no query or body. */
export function scrubEvent<Event extends ScrubbableEvent>(event: Event): Event {
  const scrubbed: ScrubbableEvent = { ...event };

  delete scrubbed.user;
  delete scrubbed.breadcrumbs;

  if (event.request !== undefined) {
    const userAgent = Object.entries(event.request.headers ?? {}).find(
      ([name]) => name.toLowerCase() === 'user-agent',
    )?.[1];

    scrubbed.request = {
      ...(event.request.url === undefined ? {} : { url: scrubText(withoutQuery(event.request.url)) }),
      ...(userAgent === undefined ? {} : { headers: { 'user-agent': userAgent } }),
    };
  }

  if (event.message !== undefined) {
    scrubbed.message = scrubText(event.message);
  }

  if (event.exception?.values !== undefined) {
    scrubbed.exception = {
      ...event.exception,
      values: event.exception.values.map((value) =>
        value.value === undefined ? value : { ...value, value: scrubText(value.value) },
      ),
    };
  }

  for (const key of ['extra', 'contexts', 'tags'] as const) {
    if (event[key] !== undefined) {
      scrubbed[key] = scrubDeep(event[key]) as Record<string, unknown>;
    }
  }

  return scrubbed as Event;
}
