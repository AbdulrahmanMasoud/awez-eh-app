import { type Locale, createTranslator } from '@awez/i18n';
import { Building, ChevronLeft, Hammer, Recycle, Store, Wrench, Zap } from 'lucide-react';
import Link from 'next/link';
import { type ReactNode, Suspense } from 'react';

import { PlaceCard, PropertyCard, ProviderCard, UsedCard } from '@/components/browse/cards';
import { NamedIcon } from '@/components/browse/named-icon';
import { ErrorState } from '@/components/error-state';
import { Skeleton } from '@/components/skeleton';
import { type Area, areaNames, areas } from '@/lib/browse/areas';
import { labelsOf } from '@/lib/browse/labels';
import {
  loadMarketplaceOptions,
  loadPlaces,
  loadProperties,
  loadProviders,
  loadRealEstateOptions,
  loadUsedItems,
  viewer,
} from '@/server/browse';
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

/** The demo's shortcuts under the header: each is a list with one filter already chosen. */
const shortcuts = [
  { key: 'home.quick.rent', href: '/real-estate?purpose=rent', icon: Building, tone: 'bg-blue-light text-blue' },
  { key: 'home.quick.craftsmen', href: '/services', icon: Wrench, tone: 'bg-orange-light text-orange' },
  { key: 'home.quick.openNow', href: '/places?open_now=true', icon: Store, tone: 'bg-green-light text-green' },
  { key: 'home.quick.land', href: '/real-estate?type=land', icon: Building, tone: 'bg-gold-light text-gold' },
  { key: 'home.quick.sale', href: '/real-estate?purpose=sale', icon: Building, tone: 'bg-blue-light text-blue' },
  { key: 'home.quick.used', href: '/used', icon: Recycle, tone: 'bg-purple-light text-purple' },
] as const;

const bodies: Record<
  Area,
  'categories.realEstateBody' | 'categories.servicesBody' | 'categories.placesBody' | 'categories.usedBody'
> = {
  'real-estate': 'categories.realEstateBody',
  services: 'categories.servicesBody',
  places: 'categories.placesBody',
  used: 'categories.usedBody',
};

function SectionHead({
  title,
  href,
  locale,
  id,
}: {
  title: string;
  href: string;
  locale: Locale;
  id?: string;
}): ReactNode {
  return (
    <div className="flex items-center justify-between px-4.5">
      <h2 id={id} className="text-lg font-bold">
        {title}
      </h2>
      <Link href={href} className="flex min-h-11 items-center gap-0.5 text-sm font-semibold text-green">
        {createTranslator(locale)('browse.seeAll')}
        <ChevronLeft aria-hidden="true" className="size-4 ltr:rotate-180" />
      </Link>
    </div>
  );
}

/**
 * Under the header: the API's failure with a retry, or the shortcuts, the urgent card, the
 * areas and the live sections (`children`, each streamed on its own).
 */
export function HomeContent({
  locale,
  home,
  children,
}: {
  locale: Locale;
  home: HomeData;
  children?: ReactNode;
}): ReactNode {
  const t = createTranslator(locale);

  if (!home.ok) {
    return (
      <div className="p-4.5">
        <ErrorState failure={home} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 pt-4.5">
      <nav aria-label={t('home.quick.label')} className="flex gap-2 overflow-x-auto px-4.5 pb-1 [scrollbar-width:none]">
        {shortcuts.map(({ key, href, icon: Icon, tone }) => (
          <Link
            key={key}
            href={href}
            className="flex min-h-11 shrink-0 items-center gap-2 rounded-full border border-line bg-card ps-1.5 pe-4 text-sm font-medium whitespace-nowrap"
          >
            <span className={`flex size-8 items-center justify-center rounded-full ${tone}`}>
              <Icon aria-hidden="true" className="size-4" />
            </span>
            {t(key)}
          </Link>
        ))}
      </nav>

      <section aria-labelledby="urgent" className="mx-4.5 flex flex-col gap-3 rounded-xl bg-orange-light p-4">
        <div className="flex items-center gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-orange text-white">
            <Zap aria-hidden="true" className="size-5.5" />
          </span>
          <div>
            <h2 id="urgent" className="font-bold">
              {t('home.urgentTitle')}
            </h2>
            <p className="text-sm text-muted">{t('home.urgentBody')}</p>
          </div>
        </div>
        <Link
          href="/urgent"
          className="flex min-h-12 items-center justify-center gap-2 rounded-md bg-orange font-semibold text-white"
        >
          <Hammer aria-hidden="true" className="size-4.5" />
          {t('home.urgentAction')}
        </Link>
      </section>

      <section aria-labelledby="areas" className="flex flex-col gap-2">
        <SectionHead title={t('home.areas')} href="/categories" locale={locale} id="areas" />
        <ul className="grid grid-cols-2 gap-3 px-4.5">
          {areaNames.map((area) => (
            <li key={area}>
              <Link href={areas[area].path} className="flex h-full flex-col gap-2 rounded-xl bg-card p-3.5">
                <span className={`flex size-11 items-center justify-center rounded-lg ${areas[area].tone}`}>
                  <NamedIcon name={areas[area].icon} className="size-6" />
                </span>
                <strong className="font-semibold">{t(areas[area].titleKey)}</strong>
                <span className="text-xs text-muted">{t(bodies[area])}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {children}
    </div>
  );
}

function FeedSkeleton({ tall }: { tall: boolean }): ReactNode {
  return (
    <div aria-hidden="true" className="flex gap-3 overflow-hidden px-4.5">
      <Skeleton className={`w-60 shrink-0 rounded-xl ${tall ? 'h-56' : 'h-24'}`} />
      <Skeleton className={`w-60 shrink-0 rounded-xl ${tall ? 'h-56' : 'h-24'}`} />
    </div>
  );
}

const rail = 'flex snap-x gap-3 overflow-x-auto px-4.5 pb-1 [scrollbar-width:none]';

/** One live section. A section the API cannot give now is left out: the page is still usable. */
async function Feed({ kind }: { kind: 'properties' | 'providers' | 'places' | 'used' }): Promise<ReactNode> {
  const { locale, signedIn } = await viewer();
  const t = createTranslator(locale);
  const context = { locale, signedIn };

  if (kind === 'properties') {
    const [answer, options] = await Promise.all([loadProperties({ sort: 'newest' }), loadRealEstateOptions(locale)]);
    const value = options.ok ? options.value : {};
    const labels = labelsOf([...(value.purposes ?? []), ...(value.types ?? [])], locale);

    return answer.ok && answer.value.rows.length > 0 ? (
      <section aria-label={t('home.newProperties')} className="flex flex-col gap-2">
        <SectionHead title={t('home.newProperties')} href="/real-estate" locale={locale} />
        <ul className={rail}>
          {answer.value.rows.slice(0, 6).map((item) => (
            <li key={item.id} className="flex w-64 shrink-0 snap-start flex-col">
              <PropertyCard item={item} context={{ ...context, labels }} />
            </li>
          ))}
        </ul>
      </section>
    ) : null;
  }

  if (kind === 'providers') {
    const answer = await loadProviders({ sort: 'rating' });

    return answer.ok && answer.value.rows.length > 0 ? (
      <section aria-label={t('home.topProviders')} className="flex flex-col gap-2">
        <SectionHead title={t('home.topProviders')} href="/services?sort=rating" locale={locale} />
        <ul className="flex flex-col gap-2.5 px-4.5">
          {answer.value.rows.slice(0, 3).map((item) => (
            <li key={item.id}>
              <ProviderCard item={item} context={context} />
            </li>
          ))}
        </ul>
      </section>
    ) : null;
  }

  if (kind === 'places') {
    const answer = await loadPlaces({ open_now: 'true' });

    return answer.ok && answer.value.rows.length > 0 ? (
      <section aria-label={t('home.openPlaces')} className="flex flex-col gap-2">
        <SectionHead title={t('home.openPlaces')} href="/places?open_now=true" locale={locale} />
        <ul className={rail}>
          {answer.value.rows.slice(0, 6).map((item) => (
            <li key={item.id} className="flex w-72 shrink-0 snap-start flex-col">
              <PlaceCard item={item} context={context} />
            </li>
          ))}
        </ul>
      </section>
    ) : null;
  }

  const [answer, options] = await Promise.all([loadUsedItems({ sort: 'newest' }), loadMarketplaceOptions(locale)]);
  const value = options.ok ? options.value : {};
  const labels = labelsOf([...(value.categories ?? []), ...(value.conditions ?? [])], locale);

  return answer.ok && answer.value.rows.length > 0 ? (
    <section aria-label={t('home.usedItems')} className="flex flex-col gap-2">
      <SectionHead title={t('home.usedItems')} href="/used" locale={locale} />
      <ul className="grid grid-cols-2 gap-3 px-4.5">
        {answer.value.rows.slice(0, 4).map((item) => (
          <li key={item.id} className="flex flex-col">
            <UsedCard item={item} context={{ ...context, labels }} />
          </li>
        ))}
      </ul>
    </section>
  ) : null;
}

export async function HomeSections({ locale }: { locale: Locale }): Promise<ReactNode> {
  return (
    <HomeContent locale={locale} home={await loadHome(locale)}>
      <Suspense fallback={<FeedSkeleton tall />}>
        <Feed kind="properties" />
      </Suspense>
      <Suspense fallback={<FeedSkeleton tall={false} />}>
        <Feed kind="providers" />
      </Suspense>
      <Suspense fallback={<FeedSkeleton tall={false} />}>
        <Feed kind="places" />
      </Suspense>
      <Suspense fallback={<FeedSkeleton tall />}>
        <Feed kind="used" />
      </Suspense>
    </HomeContent>
  );
}
