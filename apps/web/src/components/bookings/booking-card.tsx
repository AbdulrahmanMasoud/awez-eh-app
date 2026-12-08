'use client';

import type { Booking } from '@awez/api';
import { useI18n } from '@awez/i18n/react';
import { type AppLocale, formatDateTime } from '@awez/logic';
import { Building2, CalendarClock, Siren, Star, Wrench } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

/** A booking as the lists and its page share it: the page adds its timeline. */
export type BookingLike = NonNullable<Booking>;

const statuses = [
  'requested',
  'confirmed',
  'declined',
  'on_the_way',
  'in_progress',
  'completed',
  'cancelled_by_resident',
  'cancelled_by_counterpart',
  'no_show',
] as const;

export type KnownStatus = (typeof statuses)[number];

export function isKnownStatus(status: string | undefined): status is KnownStatus {
  return statuses.some((known) => known === status);
}

const tones: Readonly<Record<KnownStatus, string>> = {
  requested: 'bg-gold-light text-gold',
  confirmed: 'bg-green-light text-green-dark',
  declined: 'bg-line text-ink',
  on_the_way: 'bg-blue-light text-blue',
  in_progress: 'bg-green-light text-green-dark',
  completed: 'bg-green text-white',
  cancelled_by_resident: 'bg-line text-ink',
  cancelled_by_counterpart: 'bg-line text-ink',
  no_show: 'bg-line text-ink',
};

export function localeOf(locale: string): AppLocale {
  return locale === 'en' ? 'en' : 'ar';
}

export function BookingStatus({ status }: { status: string | undefined }): ReactNode {
  const { t } = useI18n();

  if (!isKnownStatus(status)) {
    return null;
  }

  return (
    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${tones[status]}`}>
      {t(`bookings.status.${status}`)}
    </span>
  );
}

/** An urgent request no craftsman took yet is followed on its own page. */
export function bookingHref(booking: BookingLike): string {
  const unassigned = booking.is_urgent === true && booking.counterpart === null;

  return unassigned ? `/urgent/${booking.id ?? ''}` : `/bookings/${booking.id ?? ''}`;
}

/** The other side's name as the account sees it: the platform runs a brokered viewing. */
export function otherSide(booking: BookingLike): string | null {
  if (booking.role === 'counterpart') {
    return booking.resident?.name ?? null;
  }

  return booking.counterpart?.name ?? null;
}

/** A booking in a list: what, when, with whom and where it stands. */
export function BookingCard({ booking }: { booking: BookingLike }): ReactNode {
  const { t, locale } = useI18n();
  const lang = localeOf(locale);
  const KindIcon = booking.kind === 'property_viewing' ? Building2 : Wrench;
  const other = otherSide(booking);
  const kind = booking.kind === 'property_viewing' || booking.kind === 'service_visit' ? booking.kind : null;

  return (
    <Link
      href={bookingHref(booking)}
      className="flex flex-col gap-2.5 rounded-xl border border-line bg-card p-3.5 transition-colors hover:border-green"
    >
      <span className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex flex-wrap items-center gap-2">
          {kind ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-green-light px-2.5 py-1 text-xs font-semibold text-green-dark">
              <KindIcon aria-hidden="true" className="size-3.5" />
              {t(`bookings.kinds.${kind}`)}
            </span>
          ) : null}
          {booking.is_urgent ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-orange px-2.5 py-1 text-xs font-semibold text-white">
              <Siren aria-hidden="true" className="size-3.5" />
              {t('bookings.urgent')}
            </span>
          ) : null}
        </span>
        <BookingStatus status={booking.status} />
      </span>
      <span className="text-md font-bold">{booking.subject?.title}</span>
      {booking.scheduled_at ? (
        <span className="inline-flex items-center gap-1.5 text-sm text-muted">
          <CalendarClock aria-hidden="true" className="size-4" />
          {formatDateTime(booking.scheduled_at, lang)}
        </span>
      ) : null}
      {other ? <span className="text-sm">{t('bookings.with', { name: other })}</span> : null}
      {booking.can_review ? (
        <span className="inline-flex items-center gap-1 self-start rounded-full bg-gold-light px-2.5 py-1 text-xs font-semibold text-gold">
          <Star aria-hidden="true" className="size-3.5" />
          {t('bookings.waitingReview')}
        </span>
      ) : null}
    </Link>
  );
}
