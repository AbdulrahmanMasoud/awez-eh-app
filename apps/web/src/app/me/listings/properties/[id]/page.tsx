import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { EditProperty } from '@/components/publish/property-form';
import { SignedInScreen } from '@/components/publish/signed-in-screen';
import { screenMetadata } from '@/server/screen-metadata';

export function generateMetadata(): Promise<Metadata> {
  return screenMetadata('propertyForm.editTitle');
}

export default async function Page({ params }: { params: Promise<{ id: string }> }): Promise<ReactNode> {
  const { id } = await params;

  return (
    <SignedInScreen
      path={`/me/listings/properties/${id}`}
      titleKey="propertyForm.editTitle"
      back="/me/listings?kind=properties"
    >
      <EditProperty id={id} />
    </SignedInScreen>
  );
}
