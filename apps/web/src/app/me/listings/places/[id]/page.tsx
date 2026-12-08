import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { EditPlace } from '@/components/publish/place-form';
import { SignedInScreen, screenMetadata } from '@/components/publish/signed-in-screen';

export function generateMetadata(): Promise<Metadata> {
  return screenMetadata('placeForm.editTitle');
}

export default async function Page({ params }: { params: Promise<{ id: string }> }): Promise<ReactNode> {
  const { id } = await params;

  return (
    <SignedInScreen path={`/me/listings/places/${id}`} titleKey="placeForm.editTitle" back="/me/listings?kind=places">
      <EditPlace id={id} />
    </SignedInScreen>
  );
}
