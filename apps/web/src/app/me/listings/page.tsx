import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { ListTabs, MyListings } from '@/components/publish/my-listings';
import { tabOf } from '@/lib/publish/tabs';
import { SignedInScreen } from '@/components/publish/signed-in-screen';
import { screenMetadata } from '@/server/screen-metadata';

export function generateMetadata(): Promise<Metadata> {
  return screenMetadata('listing.title');
}

/** Everything the account published or saved as a draft, one tab per kind, in every status. */
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ kind?: string | string[] }>;
}): Promise<ReactNode> {
  const tab = tabOf((await searchParams).kind);

  return (
    <SignedInScreen path={`/me/listings?kind=${tab}`} titleKey="listing.title" back="/me">
      <ListTabs current={tab} />
      <MyListings tab={tab} />
    </SignedInScreen>
  );
}
