'use client';

import type { AppNotification } from '@awez/api';
import { useMarkNotificationsRead, useNotifications } from '@awez/api/react';
import { useI18n } from '@awez/i18n/react';
import { formatRelative } from '@awez/logic';
import {
  Bell,
  BellRing,
  CalendarDays,
  type LucideIcon,
  Megaphone,
  MessageSquareText,
  Star,
  UserRound,
} from 'lucide-react';
import Link from 'next/link';
import { type ReactNode, useState } from 'react';

import { localeOf } from '@/components/bookings/booking-card';
import { ErrorState, failureOf } from '@/components/error-state';
import { Skeleton } from '@/components/skeleton';
import { Button, LinkButton } from '@/components/ui/button';
import { ErrorNote, StatusNote } from '@/components/ui/notice';
import { PushPrompt } from '@/components/push/push-prompt';
import { sitePathOf } from '@/lib/redirects';
import { useSetUnread } from '@/lib/session';
import { useOnline } from '@/lib/use-online';

/** Not read yet: the API's `read_at` is null (or absent). */
function isUnread(row: AppNotification): boolean {
  return row.read_at === null || row.read_at === undefined;
}

/** The notification groups of the API's preferences, each with its icon. */
const groupIcons: Readonly<Record<string, LucideIcon>> = {
  requests: MessageSquareText,
  bookings: CalendarDays,
  reviews: Star,
  listings: Megaphone,
  account: UserRound,
};

/**
 * The account's notifications (BUILD_PLAN W7): the unread ones under "new", the rest under
 * "earlier", newest first as the API sends them. Opening one marks it read and goes to its screen
 * on this site (the API names it by its own path).
 */
export function NotificationList(): ReactNode {
  const { t } = useI18n();
  const online = useOnline();
  const list = useNotifications();
  const setUnread = useSetUnread();
  const markRead = useMarkNotificationsRead({ onUnread: setUnread });

  if (list.isPending) {
    return <ListSkeleton />;
  }

  if (list.isError && (list.data === undefined || list.error.isGone)) {
    return <ErrorState failure={failureOf(list.error)} onRetry={() => void list.refetch()} />;
  }

  const rows = (list.data?.pages ?? []).flatMap((page) => page.rows);
  const fresh = rows.filter(isUnread);
  const earlier = rows.filter((row) => !isUnread(row));
  const open = (row: AppNotification) => {
    if (isUnread(row) && row.id !== undefined) {
      markRead.mutate({ ids: [row.id] });
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {online ? null : <StatusNote>{t('state.offlineBanner')}</StatusNote>}
      <PushPrompt />
      {rows.length === 0 ? (
        <section className="flex flex-col items-center gap-3 rounded-xl bg-card p-6 text-center">
          <BellRing aria-hidden="true" className="size-10 text-green" />
          <h2 className="text-lg font-bold">{t('notifications.emptyTitle')}</h2>
          <p className="text-muted">{t('notifications.emptyBody')}</p>
          <LinkButton href="/me/settings/notifications" look="outline">
            {t('prefs.title')}
          </LinkButton>
        </section>
      ) : null}
      {fresh.length > 0 ? (
        <div className="flex justify-end">
          <Button look="quiet" disabled={markRead.isPending} onClick={() => markRead.mutate({ all: true })}>
            {t('notifications.readAll')}
          </Button>
        </div>
      ) : null}
      {markRead.isError ? <ErrorNote>{markRead.error.message || t('state.errorFallback')}</ErrorNote> : null}
      <Group id="notifications-fresh" title={t('notifications.fresh')} rows={fresh} onOpen={open} />
      <Group id="notifications-earlier" title={t('notifications.earlier')} rows={earlier} onOpen={open} />
      {list.hasNextPage ? (
        <>
          {list.isFetchNextPageError ? <ErrorNote>{list.error?.message || t('state.errorFallback')}</ErrorNote> : null}
          <Button look="outline" disabled={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>
            {t(list.isFetchingNextPage ? 'state.loading' : 'notifications.more')}
          </Button>
        </>
      ) : null}
    </div>
  );
}

function Group({
  id,
  title,
  rows,
  onOpen,
}: {
  id: string;
  title: string;
  rows: readonly AppNotification[];
  onOpen: (row: AppNotification) => void;
}): ReactNode {
  if (rows.length === 0) {
    return null;
  }

  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <h2 id={id} className="text-sm font-semibold text-muted">
        {title}
      </h2>
      <ul className="flex flex-col gap-2">
        {rows.map((row) => (
          <li key={row.id}>
            <NotificationRow row={row} onOpen={onOpen} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function NotificationRow({ row, onOpen }: { row: AppNotification; onOpen: (row: AppNotification) => void }): ReactNode {
  const { t, locale } = useI18n();
  const [now] = useState(() => new Date());
  const Icon = groupIcons[row.group ?? ''] ?? Bell;
  const unread = isUnread(row);

  return (
    <Link
      href={sitePathOf(row.route ?? '/notifications')}
      onClick={() => onOpen(row)}
      className={`flex items-start gap-3 rounded-xl border p-3.5 ${unread ? 'border-green bg-green-light' : 'border-line bg-card'}`}
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-card text-green">
        <Icon aria-hidden="true" className="size-5" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-center gap-2">
          <span className="font-bold">{row.title}</span>
          {unread ? (
            <span className="rounded-full bg-green px-2 py-0.5 text-xs font-semibold text-white">
              {t('notifications.unread')}
            </span>
          ) : null}
        </span>
        <span className="text-sm text-muted">{row.body}</span>
        {row.created_at ? (
          <span className="text-xs text-muted">{formatRelative(row.created_at, localeOf(locale), now)}</span>
        ) : null}
      </span>
    </Link>
  );
}

function ListSkeleton(): ReactNode {
  const { t } = useI18n();

  return (
    <div aria-busy="true" className="flex flex-col gap-2">
      <span className="sr-only">{t('state.loading')}</span>
      <Skeleton className="h-20" />
      <Skeleton className="h-20" />
      <Skeleton className="h-20" />
    </div>
  );
}
