import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { AddPlace } from '@/components/publish/place-form';
import { SignedInScreen } from '@/components/publish/signed-in-screen';
import { screenMetadata } from '@/server/screen-metadata';

export function generateMetadata(): Promise<Metadata> {
  return screenMetadata('placeForm.addTitle');
}

export default function Page(): ReactNode {
  return (
    <SignedInScreen path="/add/place" titleKey="placeForm.addTitle" back="/add">
      <AddPlace />
    </SignedInScreen>
  );
}
