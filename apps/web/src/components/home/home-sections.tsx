'use client';

import { useAppConfig } from '@awez/api';
import { useI18n } from '@awez/i18n/react';
import { Sparkles } from 'lucide-react';
import type { ReactNode } from 'react';

import { ErrorState } from '@/components/error-state';
import { Skeleton } from '@/components/skeleton';

/**
 * What sits under the header. It waits for the API's configuration: a skeleton while it loads,
 * the API's message with a retry when it fails. The sections themselves come with task 003.
 */
export function HomeSections(): ReactNode {
  const { locale, t } = useI18n();
  const config = useAppConfig(locale);

  if (config.isPending) {
    return (
      <div aria-busy="true" className="flex flex-col gap-3 p-4.5">
        <span className="sr-only">{t('state.loading')}</span>
        <Skeleton className="h-6 w-2/5" />
        <div className="grid grid-cols-3 gap-3">
          <Skeleton className="h-24 rounded-lg" />
          <Skeleton className="h-24 rounded-lg" />
          <Skeleton className="h-24 rounded-lg" />
        </div>
        <Skeleton className="h-28 rounded-lg" />
      </div>
    );
  }

  if (config.isError) {
    return (
      <div className="p-4.5">
        <ErrorState error={config.error} onRetry={() => void config.refetch()} />
      </div>
    );
  }

  return (
    <section className="p-4.5">
      <div className="flex flex-col items-center gap-2 rounded-lg bg-card p-6 text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-green-light text-green">
          <Sparkles aria-hidden="true" className="size-6" />
        </span>
        <h2 className="text-lg font-bold">{t('home.comingTitle')}</h2>
        <p className="text-muted">{t('home.comingBody')}</p>
      </div>
    </section>
  );
}
