import type { BookingListKind } from '@awez/api/react';

/** The tabs of `/bookings`: the account's own first, then the ones asked of it. */
export const bookingTabs: readonly BookingListKind[] = ['mine', 'incoming'];

type Param = string | string[] | undefined;

/** The tab an address asks for (`?tab=`); the account's own when it names none this app knows. */
export function bookingTabOf(value: Param): BookingListKind {
  const first = Array.isArray(value) ? value[0] : value;

  return bookingTabs.find((tab) => tab === first?.trim()) ?? 'mine';
}

export function bookingsPath(tab: BookingListKind): string {
  return tab === 'mine' ? '/bookings' : `/bookings?tab=${tab}`;
}
