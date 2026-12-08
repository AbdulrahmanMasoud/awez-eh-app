import { z } from 'zod';

/*
 * A browser's uncaught error, as `/api/errors` takes it (BUILD_PLAN W8): small, from a page of
 * this site, a few a minute. The server forwards it to Sentry, scrubbed; the page loads no
 * Sentry code of its own.
 */

/** Larger than any honest report. */
const maxBytes = 16_000;

const reportSchema = z.object({
  kind: z.enum(['error', 'rejection', 'render']),
  message: z.string().min(1).max(2000),
  stack: z.string().max(8000).optional(),
  // A path on this site; its query is dropped below (a search can hold a phone number).
  path: z
    .string()
    .max(500)
    .regex(/^\/(?![/\\])/),
});

export type ErrorReport = z.infer<typeof reportSchema>;

export function parseErrorReport(raw: string): ErrorReport | null {
  if (raw.length > maxBytes) {
    return null;
  }

  let body: unknown;

  try {
    body = JSON.parse(raw);
  } catch {
    return null;
  }

  const parsed = reportSchema.safeParse(body);

  if (!parsed.success) {
    return null;
  }

  return { ...parsed.data, path: parsed.data.path.replace(/[?#].*$/, '') };
}

/** Sent by a page of this site: the browser says so, or the origin is the site's. */
export function fromThisSite(headers: Headers, siteUrl: string): boolean {
  const site = headers.get('sec-fetch-site');

  if (site !== null) {
    return site === 'same-origin';
  }

  const origin = headers.get('origin');

  return origin !== null && origin === new URL(siteUrl).origin;
}

/** At most `max` reports per key in each window, kept in this server's memory. */
export class ReportLimiter {
  readonly #counts = new Map<string, { start: number; count: number }>();

  constructor(
    private readonly max: number,
    private readonly windowMs: number,
  ) {}

  allows(key: string, now: number): boolean {
    const entry = this.#counts.get(key);

    if (entry === undefined || now - entry.start > this.windowMs) {
      if (this.#counts.size > 10_000) {
        // Many visitors in one window: start over rather than grow without end.
        this.#counts.clear();
      }

      this.#counts.set(key, { start: now, count: 1 });

      return true;
    }

    entry.count += 1;

    return entry.count <= this.max;
  }
}
