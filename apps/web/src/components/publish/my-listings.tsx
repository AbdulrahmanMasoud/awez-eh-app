'use client';

import type { MyPlace, MyProperty, MyUsedItem, PlaceClaim } from '@awez/api';
import { type ListingKind, useListingAction, useMyListings } from '@awez/api/react';
import { useI18n } from '@awez/i18n/react';
import { formatDate, formatNumber } from '@awez/logic';
import { ImageOff } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { ErrorState, failureOf } from '@/components/error-state';
import { Skeleton } from '@/components/skeleton';
import { Button, LinkButton } from '@/components/ui/button';
import { ErrorNote } from '@/components/ui/notice';
import { Picture } from '@/components/ui/picture';

import type { ListTab } from './kit';
import { MoveButtons, StatusTag } from './listing-status';

export const listTabs: readonly ListTab[] = ['properties', 'used-items', 'places', 'place-claims'];

const tabLabels = {
  properties: 'listing.tabProperties',
  'used-items': 'listing.tabUsed',
  places: 'listing.tabPlaces',
  'place-claims': 'listing.tabClaims',
} as const satisfies Record<ListTab, string>;

/** Where each kind is edited. */
const editPaths = {
  properties: '/me/listings/properties',
  'used-items': '/me/listings/used-items',
  places: '/me/listings/places',
} as const satisfies Record<ListingKind, string>;

export function tabOf(value: string | string[] | undefined): ListTab {
  return listTabs.find((tab) => tab === value) ?? 'properties';
}

/** The tabs of "My listings", as links so each tab has its own address. */
export function ListTabs({ current }: { current: ListTab }): ReactNode {
  const { t } = useI18n();

  return (
    <nav aria-label={t('listing.title')} className="flex gap-2 overflow-x-auto [scrollbar-width:none]">
      {listTabs.map((tab) => (
        <Link
          key={tab}
          href={`/me/listings?kind=${tab}`}
          aria-current={tab === current ? 'page' : undefined}
          className={`flex min-h-11 shrink-0 items-center rounded-full border px-4 text-sm ${tab === current ? 'border-green bg-green text-white' : 'border-line bg-card'}`}
        >
          {t(tabLabels[tab])}
        </Link>
      ))}
    </nav>
  );
}

/** The owner's listings of one kind, in every status, with what the API allows on each. */
export function MyListings({ tab }: { tab: ListTab }): ReactNode {
  return tab === 'place-claims' ? <Claims /> : <Listings kind={tab} />;
}

type Row = MyProperty | MyUsedItem | MyPlace;

function titleOf(row: Row): string {
  return ('title' in row ? row.title : undefined) ?? ('name' in row ? row.name : undefined) ?? '';
}

function thumbOf(row: Row): string | undefined {
  const photos = (row.photos ?? []) as readonly { thumb_url?: string }[];
  const logo = 'logo' in row ? (row.logo as { thumb_url?: string } | null | undefined) : undefined;

  return photos[0]?.thumb_url ?? logo?.thumb_url;
}

function Listings({ kind }: { kind: ListingKind }): ReactNode {
  const { t, locale } = useI18n();
  const lang = locale === 'en' ? 'en' : 'ar';
  const list = useMyListings(kind);
  const action = useListingAction(kind);

  if (list.isPending) {
    return <ListSkeleton />;
  }

  if (list.isError && list.data === undefined) {
    return <ErrorState failure={failureOf(list.error)} onRetry={() => void list.refetch()} />;
  }

  const rows = list.data?.pages.flatMap((page) => page.rows) ?? [];

  if (rows.length === 0) {
    return (
      <section className="flex flex-col items-center gap-3 rounded-xl bg-card p-6 text-center">
        <p className="text-muted">{t('listing.empty')}</p>
        <LinkButton href="/add">{t('listing.emptyAction')}</LinkButton>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {action.isError ? (
        <ErrorNote>{action.error.message || t('state.errorFallback')}</ErrorNote>
      ) : null}
      <ul className="flex flex-col gap-3">
        {rows.map((row) => {
          const id = row.id ?? '';
          const thumb = thumbOf(row);
          const title = titleOf(row);

          return (
            <li key={id} className="flex flex-col gap-3 rounded-xl bg-card p-3">
              <div className="flex gap-3">
                {thumb ? (
                  <Picture src={thumb} alt="" width={72} height={72} className="size-18 shrink-0 rounded-lg object-cover" />
                ) : (
                  <span className="flex size-18 shrink-0 items-center justify-center rounded-lg bg-green-light text-green-dark">
                    <ImageOff aria-hidden="true" className="size-6" />
                  </span>
                )}
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="truncate font-semibold">{title}</span>
                  <StatusTag status={row.status} />
                  <span className="text-xs text-muted">
                    {[
                      'views_count' in row && typeof row.views_count === 'number'
                        ? t('listing.views', { count: formatNumber(row.views_count, lang) })
                        : null,
                      row.created_at ? formatDate(row.created_at, lang) : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </div>
              </div>
              {row.status === 'rejected' && row.rejection_reason ? (
                <ErrorNote>{t('listing.rejected', { reason: row.rejection_reason })}</ErrorNote>
              ) : null}
              <div className="flex flex-wrap items-center gap-2">
                {row.editable ? (
                  <LinkButton look="outline" className="min-h-11 px-3.5 text-sm" href={`${editPaths[kind]}/${id}`}>
                    {t(kind === 'places' ? 'listing.manage' : 'listing.edit')}
                    <span className="sr-only">{` ${title}`}</span>
                  </LinkButton>
                ) : null}
                <MoveButtons
                  allowed={row.allowed_actions}
                  busy={action.isPending && action.variables.id === id}
                  onMove={(move) => action.mutate({ id, action: move })}
                />
              </div>
            </li>
          );
        })}
      </ul>
      <More list={list} />
    </div>
  );
}

function Claims(): ReactNode {
  const { t, locale } = useI18n();
  const lang = locale === 'en' ? 'en' : 'ar';
  const list = useMyListings('place-claims');

  if (list.isPending) {
    return <ListSkeleton />;
  }

  if (list.isError && list.data === undefined) {
    return <ErrorState failure={failureOf(list.error)} onRetry={() => void list.refetch()} />;
  }

  const rows: readonly PlaceClaim[] = list.data?.pages.flatMap((page) => page.rows) ?? [];

  if (rows.length === 0) {
    return (
      <section className="flex flex-col items-center gap-3 rounded-xl bg-card p-6 text-center">
        <p className="text-muted">{t('listing.emptyClaims')}</p>
        <LinkButton href="/places">{t('publish.claimFind')}</LinkButton>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col gap-3">
        {rows.map((claim) => (
          <li key={claim.id} className="flex flex-col gap-1.5 rounded-xl bg-card p-3">
            {claim.place?.id ? (
              <Link href={`/places/${claim.place.id}`} className="font-semibold underline-offset-4 hover:underline">
                {claim.place.name}
              </Link>
            ) : (
              <span className="font-semibold">{claim.place?.name}</span>
            )}
            <StatusTag status={claim.status} />
            <span className="text-xs text-muted">{claim.created_at ? formatDate(claim.created_at, lang) : null}</span>
            {claim.status === 'rejected' && claim.rejection_reason ? (
              <ErrorNote>{t('listing.rejected', { reason: claim.rejection_reason })}</ErrorNote>
            ) : null}
          </li>
        ))}
      </ul>
      <More list={list} />
    </div>
  );
}

function More({
  list,
}: {
  list: { hasNextPage: boolean; isFetchingNextPage: boolean; isFetchNextPageError: boolean; error: { message: string } | null; fetchNextPage: () => unknown };
}): ReactNode {
  const { t } = useI18n();

  if (!list.hasNextPage) {
    return null;
  }

  return (
    <>
      {list.isFetchNextPageError ? <ErrorNote>{list.error?.message || t('state.errorFallback')}</ErrorNote> : null}
      <Button look="outline" disabled={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>
        {t(list.isFetchingNextPage ? 'state.loading' : 'listing.more')}
      </Button>
    </>
  );
}

function ListSkeleton(): ReactNode {
  const { t } = useI18n();

  return (
    <div aria-busy="true" className="flex flex-col gap-3">
      <span className="sr-only">{t('state.loading')}</span>
      <Skeleton className="h-28" />
      <Skeleton className="h-28" />
      <Skeleton className="h-28" />
    </div>
  );
}
