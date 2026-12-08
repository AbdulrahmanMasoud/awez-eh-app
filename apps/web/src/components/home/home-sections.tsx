import { type Locale, createTranslator } from '@awez/i18n';
import { Sparkles } from 'lucide-react';
import type { ReactNode } from 'react';

import { ErrorState } from '@/components/error-state';
import { Skeleton } from '@/components/skeleton';
import { type HomeData, loadHome } from '@/server/home';

/** Shown while the server waits for the API: the shape of what is coming, never a blank screen. */
export function HomeSkeleton({ locale }: { locale: Locale }): ReactNode {
  return (
    <div aria-busy="true" className="flex flex-col gap-3 p-4.5">
      <span className="sr-only">{createTranslator(locale)('state.loading')}</span>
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

/** What sits under the header: the API's failure with a retry, or the sections (task 003 fills them). */
export function HomeContent({ locale, home }: { locale: Locale; home: HomeData }): ReactNode {
  const t = createTranslator(locale);

  if (!home.ok) {
    return (
      <div className="p-4.5">
        <ErrorState failure={home} />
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

export async function HomeSections({ locale }: { locale: Locale }): Promise<ReactNode> {
  return <HomeContent locale={locale} home={await loadHome(locale)} />;
}
