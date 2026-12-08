'use client';

import type { BookingListKind } from '@awez/api/react';
import type { ReactNode } from 'react';

import { ApiProvider } from '@/components/api-provider';
import { SignedIn } from '@/components/signed-in';

import { BookingList, BookingTabs } from './booking-lists';

/** The signed-in part of `/bookings`, loaded only for a resident (`signed-in-screens.tsx`). */
export function BookingsScreen({ tab }: { tab: BookingListKind }): ReactNode {
  return (
    <ApiProvider>
      <SignedIn>
        <BookingTabs current={tab} />
        <BookingList kind={tab} />
      </SignedIn>
    </ApiProvider>
  );
}
