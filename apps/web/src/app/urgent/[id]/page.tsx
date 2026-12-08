import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { SignedInScreen } from '@/components/publish/signed-in-screen';
import { screenMetadata } from '@/server/screen-metadata';
import { UrgentScreen } from '@/components/urgent/urgent-page';

export function generateMetadata(): Promise<Metadata> {
  return screenMetadata('urgent.title');
}

/** An urgent request while craftsmen are asked: it asks the API again every few seconds. */
export default async function Page({ params }: { params: Promise<{ id: string }> }): Promise<ReactNode> {
  const { id } = await params;

  return (
    <SignedInScreen path={`/urgent/${id}`} titleKey="urgent.title" back="/bookings">
      <UrgentScreen id={id} />
    </SignedInScreen>
  );
}
