import { createTranslator } from '@awez/i18n';
import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { NamedIcon } from '@/components/browse/named-icon';
import { type Area, areaNames, areas } from '@/lib/browse/areas';
import { nameOf } from '@/lib/browse/labels';
import {
  loadMarketplaceOptions,
  loadPlacesOptions,
  loadRealEstateOptions,
  loadServicesOptions,
  viewer,
} from '@/server/browse';

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await viewer();
  const t = createTranslator(locale);

  return {
    title: t('categories.title'),
    description: t('app.description'),
    alternates: { canonical: '/categories' },
  };
}

interface Entry {
  readonly href: string;
  readonly name: string;
  readonly icon: string | null | undefined;
}

const bodies = {
  'real-estate': 'categories.realEstateBody',
  services: 'categories.servicesBody',
  places: 'categories.placesBody',
  used: 'categories.usedBody',
} as const satisfies Record<Area, string>;

/**
 * Every area with the API's own subdivisions (types, trades, categories), each a list with that
 * filter chosen. A public index page: search engines find every list from here.
 */
export default async function CategoriesPage(): Promise<ReactNode> {
  const { locale } = await viewer();
  const t = createTranslator(locale);
  const [realEstate, services, places, used] = await Promise.all([
    loadRealEstateOptions(locale),
    loadServicesOptions(locale),
    loadPlacesOptions(locale),
    loadMarketplaceOptions(locale),
  ]);

  const entries: Record<Area, Entry[]> = {
    'real-estate': (realEstate.ok ? (realEstate.value.types ?? []) : []).map((type) => ({
      href: `/real-estate?type=${type.value ?? ''}`,
      name: nameOf(type, locale),
      icon: null,
    })),
    services: (services.ok ? (services.value.trades ?? []) : []).map((trade) => ({
      href: `/services?trade_id=${trade.id ?? ''}`,
      name: nameOf(trade, locale),
      icon: trade.icon,
    })),
    places: (places.ok ? (places.value.categories ?? []) : []).flatMap((category) => [
      { href: `/places?category_id=${category.id ?? ''}`, name: nameOf(category, locale), icon: category.icon },
      ...(category.children ?? []).map((child) => ({
        href: `/places?category_id=${child.id ?? ''}`,
        name: nameOf(child, locale),
        icon: child.icon,
      })),
    ]),
    used: (used.ok ? (used.value.categories ?? []) : []).map((category) => ({
      href: `/used?category=${category.value ?? ''}`,
      name: nameOf(category, locale),
      icon: category.icon,
    })),
  };

  return (
    <div className="flex flex-col gap-4 p-4.5">
      <h1 className="text-2xl font-bold">{t('categories.title')}</h1>
      {areaNames.map((area) => (
        <section key={area} aria-labelledby={`area-${area}`} className="flex flex-col gap-3 rounded-xl bg-card p-4">
          <Link href={areas[area].path} className="flex items-center gap-3">
            <span className={`flex size-12 shrink-0 items-center justify-center rounded-lg ${areas[area].tone}`}>
              <NamedIcon name={areas[area].icon} className="size-6" />
            </span>
            <span className="flex flex-col">
              <strong id={`area-${area}`} className="text-lg">
                {t(areas[area].titleKey)}
              </strong>
              <span className="text-sm text-muted">{t(bodies[area])}</span>
            </span>
          </Link>
          {entries[area].length > 0 ? (
            <ul className="flex flex-wrap gap-2">
              {entries[area].map((entry) => (
                <li key={entry.href}>
                  <Link
                    href={entry.href}
                    className="flex min-h-10 items-center gap-1.5 rounded-full bg-background px-3.5 text-sm"
                  >
                    {entry.icon ? <NamedIcon name={entry.icon} className="size-4 text-muted" /> : null}
                    {entry.name}
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ))}
    </div>
  );
}
