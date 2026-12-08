import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { SignedInScreen } from '@/components/publish/signed-in-screen';
import { screenMetadata } from '@/server/screen-metadata';
import { AddUsedItem } from '@/components/publish/used-item-form';

export function generateMetadata(): Promise<Metadata> {
  return screenMetadata('usedForm.addTitle');
}

export default function Page(): ReactNode {
  return (
    <SignedInScreen path="/add/used" titleKey="usedForm.addTitle" back="/add">
      <AddUsedItem />
    </SignedInScreen>
  );
}
