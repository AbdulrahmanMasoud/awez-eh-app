import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { EditUsedItem } from '@/components/publish/used-item-form';
import { SignedInScreen } from '@/components/publish/signed-in-screen';
import { screenMetadata } from '@/server/screen-metadata';

export function generateMetadata(): Promise<Metadata> {
  return screenMetadata('usedForm.editTitle');
}

export default async function Page({ params }: { params: Promise<{ id: string }> }): Promise<ReactNode> {
  const { id } = await params;

  return (
    <SignedInScreen
      path={`/me/listings/used-items/${id}`}
      titleKey="usedForm.editTitle"
      back="/me/listings?kind=used-items"
    >
      <EditUsedItem id={id} />
    </SignedInScreen>
  );
}
