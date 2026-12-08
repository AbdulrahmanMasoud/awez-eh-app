import type * as SentrySdk from '@sentry/nextjs';

import type { SentryConfig } from '@/config';

import type { ErrorReport } from './error-report';
import { scrubEvent } from './scrub';

/*
 * Error reports to Sentry (BUILD_PLAN W8): errors only (no tracing, replays or sessions), with no
 * personal data (`scrub.ts`). Sentry's code is loaded only when a DSN is set.
 */

let started: Promise<typeof SentrySdk | null> | null = null;

/** Starts Sentry once on this server, or answers null when no DSN is set. */
export function sentry(config: SentryConfig | null): Promise<typeof SentrySdk | null> {
  started ??=
    config === null
      ? Promise.resolve(null)
      : import('@sentry/nextjs').then((Sentry) => {
          Sentry.init({
            dsn: config.dsn,
            environment: config.environment,
            release: process.env.AWEZ_REVISION,
            // Nothing about the visitor or the request is collected; `scrubEvent` checks again.
            dataCollection: {
              userInfo: false,
              cookies: false,
              httpHeaders: { request: { allow: ['user-agent'] }, response: false },
              httpBodies: [],
              urlQueryParams: false,
              databaseQueryData: false,
            },
            tracesSampleRate: 0,
            maxBreadcrumbs: 0,
            beforeSend: (event) => scrubEvent(event),
            beforeSendTransaction: () => null,
          });

          return Sentry;
        });

  return started;
}

/** A browser's error, sent on as one event with the page it happened on. */
export async function reportBrowserError(
  config: SentryConfig | null,
  report: ErrorReport,
  userAgent: string | null,
): Promise<void> {
  const Sentry = await sentry(config);

  if (Sentry === null) {
    return;
  }

  const error = new Error(report.message);

  error.name = report.kind === 'rejection' ? 'UnhandledRejection' : 'BrowserError';
  error.stack = report.stack ?? `${error.name}: ${report.message}`;

  Sentry.captureException(error, {
    tags: { side: 'browser', kind: report.kind },
    extra: { path: report.path },
    ...(userAgent === null ? {} : { contexts: { browser: { user_agent: userAgent } } }),
  });
  // A short request: send now rather than when the batch fills.
  await Sentry.flush(2000);
}
