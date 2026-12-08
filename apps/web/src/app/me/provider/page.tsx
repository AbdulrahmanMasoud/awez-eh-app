import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { ProviderScreen } from '@/components/publish/provider-screen';
import { SignedInScreen } from '@/components/publish/signed-in-screen';
import { screenMetadata } from '@/server/screen-metadata';

export function generateMetadata(): Promise<Metadata> {
  return screenMetadata('providerForm.title');
}

export default function Page(): ReactNode {
  return (
    <SignedInScreen path="/me/provider" titleKey="providerForm.title" back="/me">
      <ProviderScreen />
    </SignedInScreen>
  );
}
