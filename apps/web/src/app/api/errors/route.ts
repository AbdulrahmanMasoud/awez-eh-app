import { serverConfig } from '@/config';
import { ReportLimiter, fromThisSite, parseErrorReport } from '@/server/error-report';
import { reportBrowserError } from '@/server/sentry';

/** A few reports a minute from each address; a page in a loop of errors sends no more. */
const limiter = new ReportLimiter(5, 60_000);

/**
 * `POST /api/errors`: a page's uncaught error (`components/error-reporter.tsx`), forwarded to
 * Sentry scrubbed. Always 204: a page has nothing to do with the answer, and a refused report
 * says nothing about why.
 */
export async function POST(request: Request): Promise<Response> {
  const config = serverConfig();
  const done = new Response(null, { status: 204 });

  const length = Number(request.headers.get('content-length') ?? '0');

  if (config.sentry === null || length > 16_000 || !fromThisSite(request.headers, config.siteUrl)) {
    return done;
  }

  const address = (request.headers.get('x-forwarded-for') ?? '').split(',')[0]?.trim() || 'unknown';

  if (!limiter.allows(address, Date.now())) {
    return done;
  }

  const report = parseErrorReport(await request.text());

  if (report !== null) {
    await reportBrowserError(config.sentry, report, request.headers.get('user-agent'));
  }

  return done;
}
