import { createTranslator } from '@awez/i18n';
import type { Metadata } from 'next';
import Link from 'next/link';
import { type ReactNode, Suspense } from 'react';

import { PlaceCard, PropertyCard, ProviderCard, UsedCard } from '@/components/browse/cards';
import { NamedIcon } from '@/components/browse/named-icon';
import { SearchBox } from '@/components/browse/search-box';
import { ErrorState } from '@/components/error-state';
import { Skeleton } from '@/components/skeleton';
import { LinkButton } from '@/components/ui/button';
import { type Area, areaNames, areas } from '@/lib/browse/areas';
import type { SearchParams } from '@/lib/browse/filters';
import { labelsOf, nameOf } from '@/lib/browse/labels';
import { loadMarketplaceOptions, loadRealEstateOptions, loadSearch, viewer } from '@/server/browse';

interface Props {
  readonly searchParams: Promise<SearchParams>;
}

function termOf(params: SearchParams): string {
  const value = params.q;

  return (Array.isArray(value) ? value[0] : value)?.trim().slice(0, 100) ?? '';
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { locale } = await viewer();
  const t = createTranslator(locale);
  const term = termOf(await searchParams);

  // A results page is the search engine's own business, not a page to index.
  return { title: term ? t('search.resultsFor', { term }) : t('search.title'), robots: { index: false, follow: true } };
}

export default async function SearchPage({ searchParams }: Props): Promise<ReactNode> {
  const { locale } = await viewer();
  const t = createTranslator(locale);
  const term = termOf(await searchParams);

  return (
    <div className="flex flex-col gap-4 p-4.5">
      <h1 className="text-2xl font-bold">{term ? t('search.resultsFor', { term }) : t('search.title')}</h1>
      <SearchBox term={term} />
      {term ? (
        <Suspense
          key={term}
          fallback={
            <div aria-busy="true" className="flex flex-col gap-3">
              <span className="sr-only">{t('state.loading')}</span>
              <Skeleton className="h-24 rounded-xl" />
              <Skeleton className="h-24 rounded-xl" />
            </div>
          }
        >
          <Results term={term} />
        </Suspense>
      ) : (
        <>
          <p className="text-muted">{t('search.prompt')}</p>
          <nav aria-label={t('categories.title')} className="grid grid-cols-2 gap-3">
            {areaNames.map((area) => (
              <Link key={area} href={areas[area].path} className="flex items-center gap-2 rounded-xl bg-card p-3">
                <span className={`flex size-10 items-center justify-center rounded-lg ${areas[area].tone}`}>
                  <NamedIcon name={areas[area].icon} className="size-5" />
                </span>
                <span className="font-semibold">{t(areas[area].titleKey)}</span>
              </Link>
            ))}
          </nav>
        </>
      )}
    </div>
  );
}

const rows = {
  properties: { area: 'real-estate', title: 'search.properties' },
  providers: { area: 'services', title: 'search.providers' },
  places: { area: 'places', title: 'search.places' },
  used_items: { area: 'used', title: 'search.usedItems' },
} as const satisfies Record<string, { area: Area; title: string }>;

async function Results({ term }: { term: string }): Promise<ReactNode> {
  const { locale, signedIn } = await viewer();
  const t = createTranslator(locale);
  const [answer, realEstate, marketplace] = await Promise.all([
    loadSearch(term),
    loadRealEstateOptions(locale),
    loadMarketplaceOptions(locale),
  ]);

  if (!answer.ok) {
    return <ErrorState failure={answer.failure} />;
  }

  const found = answer.value;
  const labels = new Map([
    ...labelsOf(
      [...((realEstate.ok && realEstate.value.purposes) || []), ...((realEstate.ok && realEstate.value.types) || [])],
      locale,
    ),
    ...labelsOf(
      [
        ...((marketplace.ok && marketplace.value.categories) || []),
        ...((marketplace.ok && marketplace.value.conditions) || []),
      ],
      locale,
    ),
  ]);
  const context = { locale, signedIn, labels };
  const shortcuts = [
    ...(found.trades?.items ?? []).map((item) => ({
      href: `/services?trade_id=${item.id ?? ''}`,
      name: nameOf(item, locale),
      icon: item.icon,
      kind: t('search.suggestionTypes.trade'),
    })),
    ...(found.place_categories?.items ?? []).map((item) => ({
      href: `/places?category_id=${item.id ?? ''}`,
      name: nameOf(item, locale),
      icon: item.icon,
      kind: t('search.suggestionTypes.place_category'),
    })),
    ...(found.districts?.items ?? []).map((item) => ({
      href: `/places/district/${item.id ?? ''}`,
      name: nameOf(item, locale),
      icon: 'map-pin',
      kind: t('search.suggestionTypes.district'),
    })),
  ];
  const total =
    shortcuts.length +
    (found.properties?.total ?? 0) +
    (found.providers?.total ?? 0) +
    (found.places?.total ?? 0) +
    (found.used_items?.total ?? 0);

  if (total === 0) {
    return (
      <section className="flex flex-col items-center gap-3 rounded-xl bg-card p-6 text-center">
        <h2 className="text-lg font-bold">{t('search.noResults', { term })}</h2>
        {found.hint ? <p className="text-muted">{found.hint}</p> : null}
        <p className="text-muted">{t('search.noResultsBody')}</p>
        <LinkButton href="/requests/new">{t('browse.writeRequest')}</LinkButton>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {found.hint ? <p className="text-sm text-muted">{found.hint}</p> : null}
      {shortcuts.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {shortcuts.map((entry) => (
            <li key={entry.href}>
              <Link href={entry.href} className="flex min-h-11 items-center gap-2 rounded-full bg-card px-4 text-sm">
                <NamedIcon name={entry.icon} className="size-4 text-green" />
                <span className="font-semibold">{entry.name}</span>
                <span className="text-xs text-muted">{entry.kind}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      <Group group="properties" term={term} total={found.properties?.total} locale={locale}>
        {(found.properties?.items ?? []).map((item) => (
          <li key={item.id} className="flex flex-col">
            <PropertyCard item={item} context={context} />
          </li>
        ))}
      </Group>
      <Group group="providers" term={term} total={found.providers?.total} locale={locale}>
        {(found.providers?.items ?? []).map((item) => (
          <li key={item.id} className="flex flex-col">
            <ProviderCard item={item} context={context} />
          </li>
        ))}
      </Group>
      <Group group="places" term={term} total={found.places?.total} locale={locale}>
        {(found.places?.items ?? []).map((item) => (
          <li key={item.id} className="flex flex-col">
            <PlaceCard item={item} context={context} />
          </li>
        ))}
      </Group>
      <Group group="used_items" term={term} total={found.used_items?.total} locale={locale}>
        {(found.used_items?.items ?? []).map((item) => (
          <li key={item.id} className="flex flex-col">
            <UsedCard item={item} context={context} />
          </li>
        ))}
      </Group>
    </div>
  );
}

/** One kind of result: its count, a few rows, and the area's list searched for the same words. */
function Group({
  group,
  term,
  total,
  locale,
  children,
}: {
  group: keyof typeof rows;
  term: string;
  total: number | undefined;
  locale: 'ar' | 'en';
  children: ReactNode[];
}): ReactNode {
  if (children.length === 0) {
    return null;
  }

  const t = createTranslator(locale);
  const { area, title } = rows[group];

  return (
    <section aria-labelledby={`group-${group}`} className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <h2 id={`group-${group}`} className="text-lg font-bold">
          {t('search.group', { title: t(title), count: total ?? children.length })}
        </h2>
        <Link
          href={`${areas[area].path}?q=${encodeURIComponent(term)}`}
          className="flex min-h-11 items-center text-sm font-semibold text-green"
        >
          {t('browse.seeAll')}
        </Link>
      </div>
      <ul className={`grid gap-3 ${area === 'real-estate' || area === 'used' ? 'grid-cols-2' : ''}`}>{children}</ul>
    </section>
  );
}
