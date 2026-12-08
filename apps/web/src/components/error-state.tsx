'use client';

import { useT } from '@awez/i18n/react';
import { RefreshCw, TriangleAlert } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { type ReactNode, useTransition } from 'react';

interface Failure {
  /** The API's own message, already translated. Empty when nothing answered. */
  readonly message: string;
  /** Whether the request never arrived (offline, or the API could not be reached). */
  readonly unreachable: boolean;
}

/** What a screen needs of an `ApiError`, as plain values a server component can pass on. */
export function failureOf(error: { message: string; isNetwork: boolean }): Failure {
  return { message: error.message, unreachable: error.isNetwork };
}

/**
 * A failed load: the API's message when it gave one, ours when nothing answered, and one next
 * step. `onRetry` asks again; without it the page itself is asked again from the server.
 */
export function ErrorState({ failure, onRetry }: { failure: Failure; onRetry?: () => void }): ReactNode {
  const t = useT();
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();

  return (
    <div role="alert" className="flex flex-col items-center gap-3 rounded-lg bg-card p-6 text-center">
      <TriangleAlert aria-hidden="true" className="size-8 text-orange" />
      <h2 className="text-lg font-bold">{t('state.errorTitle')}</h2>
      <p className="text-muted">
        {failure.message || t(failure.unreachable ? 'state.offlineBody' : 'state.errorFallback')}
      </p>
      <button
        type="button"
        disabled={refreshing}
        onClick={onRetry ?? (() => startRefresh(() => router.refresh()))}
        className="flex min-h-11 items-center gap-2 rounded-md bg-green px-5 font-semibold text-white disabled:opacity-60"
      >
        <RefreshCw aria-hidden="true" className="size-4" />
        {t('state.retry')}
      </button>
    </div>
  );
}
