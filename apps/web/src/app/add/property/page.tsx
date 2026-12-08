import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { AddProperty } from '@/components/publish/property-form';
import { SignedInScreen } from '@/components/publish/signed-in-screen';
import { screenMetadata } from '@/server/screen-metadata';

export function generateMetadata(): Promise<Metadata> {
  return screenMetadata('propertyForm.addTitle');
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ purpose?: string | string[] }>;
}): Promise<ReactNode> {
  const purpose = (await searchParams).purpose === 'rent' ? 'rent' : 'sale';

  return (
    <SignedInScreen path={`/add/property?purpose=${purpose}`} titleKey="propertyForm.addTitle" back="/add">
      <AddProperty purpose={purpose} />
    </SignedInScreen>
  );
}
