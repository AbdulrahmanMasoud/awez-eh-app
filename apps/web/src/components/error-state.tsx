'use client';

import type { ApiError } from '@awez/api';
import { useT } from '@awez/i18n/react';
import { RefreshCw, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';

/**
 * A failed load: the API's own message (already translated) when it gave one, and one next
 * step. A failed connection has no message of the API's, so ours is used.
 */
export function ErrorState({ error, onRetry }: { error: ApiError; onRetry: () => void }): ReactNode {
  const t = useT();

  return (
    <div role="alert" className="flex flex-col items-center gap-3 rounded-lg bg-card p-6 text-center">
      <TriangleAlert aria-hidden="true" className="size-8 text-orange" />
      <h2 className="text-lg font-bold">{t('state.errorTitle')}</h2>
      <p className="text-muted">{error.message || t(error.isNetwork ? 'state.offlineBody' : 'state.errorFallback')}</p>
      <button
        type="button"
        onClick={onRetry}
        className="flex min-h-11 items-center gap-2 rounded-md bg-green px-5 font-semibold text-white"
      >
        <RefreshCw aria-hidden="true" className="size-4" />
        {t('state.retry')}
      </button>
    </div>
  );
}
