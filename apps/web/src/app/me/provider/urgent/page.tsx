import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { ProviderUrgentScreen } from '@/components/provider-mode/provider-urgent';
import { SignedInScreen } from '@/components/publish/signed-in-screen';
import { screenMetadata } from '@/server/screen-metadata';

export function generateMetadata(): Promise<Metadata> {
  return screenMetadata('providerMode.title');
}

/** Craftsman mode: available for urgent jobs or not, the record, and the jobs asked now. */
export default function Page(): ReactNode {
  return (
    <SignedInScreen path="/me/provider/urgent" titleKey="providerMode.title" back="/me/provider">
      <ProviderUrgentScreen />
    </SignedInScreen>
  );
}
