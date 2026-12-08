'use client';

import { type BookingListKind, useBookingList } from '@awez/api/react';
import type { MessageKey } from '@awez/i18n';
import { useI18n } from '@awez/i18n/react';
import { CalendarDays } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { ErrorState, failureOf } from '@/components/error-state';
import { Skeleton } from '@/components/skeleton';
import { Button, LinkButton } from '@/components/ui/button';
import { ErrorNote, StatusNote } from '@/components/ui/notice';
import { bookingTabs, bookingsPath } from '@/lib/bookings/tabs';
import { useOnline } from '@/lib/use-online';

import { type BookingLike, BookingCard } from './booking-card';

/** The two tabs as links, so each has its own address (`?tab=`). */
export function BookingTabs({ current }: { current: BookingListKind }): ReactNode {
  const { t } = useI18n();

  return (
    <nav aria-label={t('bookings.title')} className="flex gap-2 overflow-x-auto [scrollbar-width:none]">
      {bookingTabs.map((tab) => (
        <Link
          key={tab}
          href={bookingsPath(tab)}
          aria-current={tab === current ? 'page' : undefined}
          className={`flex min-h-11 shrink-0 items-center rounded-full border px-4 text-sm ${tab === current ? 'border-green bg-green text-white' : 'border-line bg-card'}`}
        >
          {t(`bookings.tabs.${tab}`)}
        </Link>
      ))}
    </nav>
  );
}

/** What an empty tab says, with its one next step. */
const empties = {
  mine: { text: 'bookings.emptyMine', action: 'bookings.emptyMineAction', href: '/services' },
  incoming: { text: 'bookings.emptyIncoming', action: 'bookings.emptyIncomingAction', href: '/me/provider' },
} as const satisfies Record<BookingListKind, { text: MessageKey; action: MessageKey; href: string }>;

/** One tab's bookings, page after page as the API's cursor goes. */
export function BookingList({ kind }: { kind: BookingListKind }): ReactNode {
  const { t } = useI18n();
  const online = useOnline();
  const list = useBookingList(kind);

  if (list.isPending) {
    return <ListSkeleton />;
  }

  if (list.isError && (list.data === undefined || list.error.isGone)) {
    return <ErrorState failure={failureOf(list.error)} onRetry={() => void list.refetch()} />;
  }

  // Both lists answer with the booking resource, without its timeline.
  const rows = (list.data?.pages ?? []).flatMap((page) => page.rows as readonly BookingLike[]);

  return (
    <div className="flex flex-col gap-3">
      {online ? null : <StatusNote>{t('state.offlineBanner')}</StatusNote>}
      {rows.length === 0 ? (
        <section className="flex flex-col items-center gap-3 rounded-xl bg-card p-6 text-center">
          <CalendarDays aria-hidden="true" className="size-10 text-green" />
          <p className="text-muted">{t(empties[kind].text)}</p>
          <LinkButton href={empties[kind].href}>{t(empties[kind].action)}</LinkButton>
        </section>
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((row) => (
            <li key={row.id}>
              <BookingCard booking={row} />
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
      <Skeleton className="h-32" />
      <Skeleton className="h-32" />
      <Skeleton className="h-32" />
    </div>
  );
}
