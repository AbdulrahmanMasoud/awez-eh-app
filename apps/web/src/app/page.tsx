import { type ReactNode, Suspense } from 'react';

import { BellLink, BellWithCount } from '@/components/home/bell';
import { CityName, CityPill } from '@/components/home/city-pill';
import { Hero } from '@/components/home/hero';
import { HomeSections, HomeSkeleton } from '@/components/home/home-sections';
import { currentLocale } from '@/server/locale';

/**
 * A public page, drawn on the server (CLAUDE.md rule 8). The header goes out at once; what
 * waits for the API streams in behind a skeleton.
 */
export default async function Home(): Promise<ReactNode> {
  const locale = await currentLocale();

  return (
    <>
      <Hero
        locale={locale}
        now={new Date()}
        city={
          <Suspense fallback={<CityName locale={locale} />}>
            <CityPill locale={locale} />
          </Suspense>
        }
        bell={
          <Suspense fallback={<BellLink locale={locale} />}>
            <BellWithCount locale={locale} />
          </Suspense>
        }
      />
      <Suspense fallback={<HomeSkeleton locale={locale} />}>
        <HomeSections locale={locale} />
      </Suspense>
    </>
  );
}
