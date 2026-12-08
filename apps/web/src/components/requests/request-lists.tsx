'use client';

import { type OpenRequestFilters, type RequestListKind, useDistricts, useRequestList } from '@awez/api/react';
import { type MessageKey } from '@awez/i18n';
import { useI18n } from '@awez/i18n/react';
import { ClipboardList, Search } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { ReactNode } from 'react';

import { ErrorState, failureOf } from '@/components/error-state';
import { Skeleton } from '@/components/skeleton';
import { Button, LinkButton } from '@/components/ui/button';
import { ErrorNote, StatusNote } from '@/components/ui/notice';
import { requestTabs, requestsPath } from '@/lib/requests/tabs';
import { useOnline } from '@/lib/use-online';

import { type RequestLike, RequestCard, useOpenedAt } from './request-card';

const tabLabels = {
  open: 'requests.tabOpen',
  'for-me': 'requests.tabForMe',
  mine: 'requests.tabMine',
  replied: 'requests.tabReplied',
} as const satisfies Record<RequestListKind, MessageKey>;

/** The tabs as links, so each has its own address (`?tab=`). */
export function RequestTabs({ current }: { current: RequestListKind }): ReactNode {
  const { t } = useI18n();

  return (
    <nav aria-label={t('requests.title')} className="flex gap-2 overflow-x-auto [scrollbar-width:none]">
      {requestTabs.map((tab) => (
        <Link
          key={tab}
          href={requestsPath(tab)}
          aria-current={tab === current ? 'page' : undefined}
          className={`flex min-h-11 shrink-0 items-center rounded-full border px-4 text-sm ${tab === current ? 'border-green bg-green text-white' : 'border-line bg-card'}`}
        >
          {t(tabLabels[tab])}
        </Link>
      ))}
    </nav>
  );
}

const chipClass = (on: boolean): string =>
  `flex min-h-11 shrink-0 items-center rounded-full border px-4 text-sm ${on ? 'border-green bg-green-light font-semibold text-green-dark' : 'border-line bg-card'}`;

/** The feed's search, its two areas and a district, all kept in the address. */
export function OpenFilters({ filters }: { filters: OpenRequestFilters }): ReactNode {
  const { t, locale } = useI18n();
  const router = useRouter();
  const districts = useDistricts(locale);
  const areas = [
    [undefined, 'requests.allAreas'],
    ['marketplace', 'requests.areas.marketplace'],
    ['other', 'requests.areas.other'],
  ] as const;

  return (
    <div className="flex flex-col gap-3">
      <form role="search" action="/requests" className="flex gap-2">
        <input type="hidden" name="tab" value="open" />
        {filters.area ? <input type="hidden" name="area" value={filters.area} /> : null}
        {filters.district_id ? <input type="hidden" name="district" value={filters.district_id} /> : null}
        <label className="flex min-h-11 flex-1 items-center gap-2 rounded-md border border-line bg-card px-3">
          <Search aria-hidden="true" className="size-5 shrink-0 text-muted" />
          <span className="sr-only">{t('requests.search')}</span>
          <input
            type="search"
            name="q"
            maxLength={100}
            defaultValue={filters.q ?? ''}
            placeholder={t('requests.search')}
            className="min-w-0 flex-1 bg-transparent py-2 outline-none"
          />
        </label>
        <Button type="submit" look="outline">
          {t('requests.searchAction')}
        </Button>
      </form>
      <div className="flex gap-2 overflow-x-auto [scrollbar-width:none]">
        {areas.map(([area, label]) => (
          <Link
            key={label}
            href={requestsPath('open', { ...filters, area })}
            aria-current={filters.area === area ? 'true' : undefined}
            className={chipClass(filters.area === area)}
          >
            {t(label)}
          </Link>
        ))}
      </div>
      {districts.data && districts.data.length > 0 ? (
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t('requests.district')}
          <select
            value={filters.district_id ?? ''}
            onChange={(event) =>
              router.push(requestsPath('open', { ...filters, district_id: event.target.value || undefined }))
            }
            className="min-h-11 rounded-md border border-line bg-card px-3"
          >
            <option value="">{t('browse.allDistricts')}</option>
            {districts.data.map((district) => (
              <option key={district.id} value={district.id}>
                {(locale === 'en' ? district.name_en : district.name_ar) ?? district.name_ar}
              </option>
            ))}
          </select>
        </label>
      ) : null}
    </div>
  );
}

/** What an empty tab says, with its one next step. */
const empties = {
  open: { text: 'requests.emptyOpen', action: 'requests.write', href: '/requests/new' },
  'for-me': { text: 'requests.emptyForMe', action: 'requests.emptyForMeAction', href: '/me/provider' },
  mine: { text: 'requests.emptyMine', action: 'requests.write', href: '/requests/new' },
  replied: { text: 'requests.emptyReplied', action: 'requests.emptyRepliedAction', href: '/requests?tab=open' },
} as const satisfies Record<RequestListKind, { text: MessageKey; action: MessageKey; href: string }>;

/** One tab's requests, page after page as the API's cursor goes. */
export function RequestList({
  kind,
  filters = {},
}: {
  kind: RequestListKind;
  filters?: OpenRequestFilters;
}): ReactNode {
  const { t } = useI18n();
  const online = useOnline();
  const now = useOpenedAt();
  const list = useRequestList(kind, filters);

  if (list.isPending) {
    return <ListSkeleton />;
  }

  if (list.isError && (list.data === undefined || list.error.isGone)) {
    return <ErrorState failure={failureOf(list.error)} onRetry={() => void list.refetch()} />;
  }

  const pages = list.data?.pages ?? [];
  const rows: readonly RequestLike[] = pages.flatMap((page) => page.rows as readonly RequestLike[]);
  const hint = pages[0]?.hint ?? null;

  return (
    <div className="flex flex-col gap-3">
      {online ? null : <StatusNote>{t('state.offlineBanner')}</StatusNote>}
      {rows.length === 0 ? (
        <section className="flex flex-col items-center gap-3 rounded-xl bg-card p-6 text-center">
          <ClipboardList aria-hidden="true" className="size-10 text-green" />
          {hint ? <p className="text-muted">{hint}</p> : null}
          <p className="text-muted">{t(empties[kind].text)}</p>
          <LinkButton href={empties[kind].href}>{t(empties[kind].action)}</LinkButton>
        </section>
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((row) => (
            <li key={row.id}>
              <RequestCard request={row} now={now} />
            </li>
          ))}
        </ul>
      )}
      {list.hasNextPage ? (
        <>
          {list.isFetchNextPageError ? <ErrorNote>{list.error?.message || t('state.errorFallback')}</ErrorNote> : null}
          <Button look="outline" disabled={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>
            {t(list.isFetchingNextPage ? 'state.loading' : 'listing.more')}
          </Button>
        </>
      ) : null}
    </div>
  );
}

function ListSkeleton(): ReactNode {
  const { t } = useI18n();

  return (
    <div aria-busy="true" className="flex flex-col gap-3">
      <span className="sr-only">{t('state.loading')}</span>
      <Skeleton className="h-36" />
      <Skeleton className="h-36" />
      <Skeleton className="h-36" />
    </div>
  );
}
