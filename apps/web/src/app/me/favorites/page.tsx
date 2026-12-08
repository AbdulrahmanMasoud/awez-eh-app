import type { FavoriteType } from '@awez/api';
import { createTranslator } from '@awez/i18n';
import { ChevronLeft } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { FavoriteButton } from '@/components/browse/favorite-button';
import { NamedIcon } from '@/components/browse/named-icon';
import { ErrorState } from '@/components/error-state';
import { PageHeader } from '@/components/ui/page-header';
import { LinkButton } from '@/components/ui/button';
import { areaOfType, areas, itemHref } from '@/lib/browse/areas';
import type { SearchParams } from '@/lib/browse/filters';
import { loadFavorites, viewer } from '@/server/browse';
import { requireSession } from '@/server/guard';

const types = ['property', 'provider', 'place', 'used_item'] as const satisfies readonly FavoriteType[];

function typeOf(params: SearchParams): FavoriteType | undefined {
  const value = params.type;

  return types.find((type) => type === value);
}

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await viewer();

  return { title: createTranslator(locale)('favorites.title'), robots: { index: false } };
}

/**
 * What the resident saved. A row the API marks `available: false` (sold, removed) stays, greyed,
 * so it can be taken off; the heart takes any row off.
 */
export default async function FavoritesPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}): Promise<ReactNode> {
  await requireSession('/me/favorites');

  const { locale } = await viewer();
  const t = createTranslator(locale);
  const type = typeOf(await searchParams);
  const answer = await loadFavorites(type);

  return (
    <div className="flex flex-col gap-4 p-4.5">
      <PageHeader title={t('favorites.title')} back="/me" locale={locale} />
      <nav aria-label={t('favorites.title')} className="flex gap-2 overflow-x-auto [scrollbar-width:none]">
        {[undefined, ...types].map((entry) => (
          <Link
            key={entry ?? 'all'}
            href={entry ? `/me/favorites?type=${entry}` : '/me/favorites'}
            aria-current={entry === type ? 'true' : undefined}
            className={`flex min-h-10 shrink-0 items-center rounded-full border px-4 text-sm ${entry === type ? 'border-green bg-green text-white' : 'border-line bg-card'}`}
          >
            {t(`favorites.types.${entry ?? 'all'}`)}
          </Link>
        ))}
      </nav>

      {!answer.ok ? (
        <ErrorState failure={answer.failure} />
      ) : answer.value.length === 0 ? (
        <section className="flex flex-col items-center gap-3 rounded-xl bg-card p-6 text-center">
          <p className="text-muted">{t('favorites.empty')}</p>
          <LinkButton href="/categories">{t('favorites.browse')}</LinkButton>
        </section>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {answer.value.map((favorite) => {
            const area = areaOfType(favorite.type ?? '');
            const id = favorite.id ?? '';

            if (area === null) {
              return null;
            }

            const available = favorite.available !== false;

            return (
              <li
                key={`${favorite.type ?? ''}-${id}`}
                className="relative flex items-center gap-3 rounded-xl bg-card p-3"
              >
                <span className={`flex size-12 shrink-0 items-center justify-center rounded-lg ${areas[area].tone}`}>
                  <NamedIcon name={areas[area].icon} className="size-6" />
                </span>
                <div className="flex min-w-0 flex-1 flex-col">
                  {available ? (
                    <Link
                      href={itemHref(area, id)}
                      className='truncate font-semibold after:absolute after:inset-0 after:content-[""]'
                    >
                      {favorite.title}
                    </Link>
                  ) : (
                    <span className="truncate font-semibold text-muted line-through">{favorite.title}</span>
                  )}
                  <span className="text-sm text-muted">
                    {available ? t(areas[area].titleKey) : t('favorites.unavailable')}
                  </span>
                </div>
                <div className="relative z-10">
                  <FavoriteButton type={areas[area].favorite} id={id} saved signedIn />
                </div>
                {available ? <ChevronLeft aria-hidden="true" className="size-4 text-muted ltr:rotate-180" /> : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
