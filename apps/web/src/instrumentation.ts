import type { Instrumentation } from 'next';

import { productionProblems, serverConfig } from '@/config';

/**
 * At start: a production server lacking its addresses stops here with what to set, instead of
 * running against localhost; then Sentry starts when it is configured (errors only).
 */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || process.env.NEXT_PHASE === 'phase-production-build') {
    return;
  }

  // Node only, so the edge bundle never meets process.exit.
  const { stopUnlessConfigured } = await import('@/server/startup');

  stopUnlessConfigured(productionProblems());

  const { sentry } = await import('@/server/sentry');

  await sentry(serverConfig().sentry);
}

/** The server's own errors (pages, routes), to Sentry when it is configured. */
export const onRequestError: Instrumentation.onRequestError = async (...args) => {
  if (process.env.NEXT_RUNTIME !== 'nodejs') {
    return;
  }

  const { sentry } = await import('@/server/sentry');
  const Sentry = await sentry(serverConfig().sentry);

  Sentry?.captureRequestError(...args);
};
