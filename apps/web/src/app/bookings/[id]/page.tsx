import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { BookingScreen } from '@/components/bookings/booking-page';
import { SignedInScreen } from '@/components/publish/signed-in-screen';
import { screenMetadata } from '@/server/screen-metadata';

export function generateMetadata(): Promise<Metadata> {
  return screenMetadata('bookings.detailTitle');
}

/** A booking's page, for either side: where it stands, its steps, and the moves the API allows. */
export default async function Page({ params }: { params: Promise<{ id: string }> }): Promise<ReactNode> {
  const { id } = await params;

  return (
    <SignedInScreen path={`/bookings/${id}`} titleKey="bookings.detailTitle" back="/bookings">
      <BookingScreen id={id} />
    </SignedInScreen>
  );
}
