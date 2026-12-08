import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { SignedInScreen } from '@/components/publish/signed-in-screen';
import { screenMetadata } from '@/server/screen-metadata';
import { RequestScreen } from '@/components/requests/request-page';

export function generateMetadata(): Promise<Metadata> {
  return screenMetadata('requests.pageTitle');
}

/** A request's page: for its owner with every reply, for a reader with their own reply or the form. */
export default async function Page({ params }: { params: Promise<{ id: string }> }): Promise<ReactNode> {
  const { id } = await params;

  return (
    <SignedInScreen path={`/requests/${id}`} titleKey="requests.pageTitle" back="/requests">
      <RequestScreen id={id} />
    </SignedInScreen>
  );
}
