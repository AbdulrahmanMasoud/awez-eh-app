import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { SignedInScreen } from '@/components/publish/signed-in-screen';
import { screenMetadata } from '@/server/screen-metadata';
import { NewRequest } from '@/components/requests/request-form';

export function generateMetadata(): Promise<Metadata> {
  return screenMetadata('requests.newTitle');
}

/** Write a request: what the resident wants, sent to the people who can answer it. */
export default async function Page(): Promise<ReactNode> {
  return (
    <SignedInScreen path="/requests/new" titleKey="requests.newTitle" back="/requests">
      <NewRequest />
    </SignedInScreen>
  );
}
