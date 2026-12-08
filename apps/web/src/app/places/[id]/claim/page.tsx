import { createTranslator } from '@awez/i18n';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { ErrorState } from '@/components/error-state';
import { ClaimForm } from '@/components/publish/claim-form';
import { SignedInScreen } from '@/components/publish/signed-in-screen';
import { screenMetadata } from '@/server/screen-metadata';
import { StatusNote } from '@/components/ui/notice';
import { loadPlace } from '@/server/browse';
import { currentLocale } from '@/server/locale';

export function generateMetadata(): Promise<Metadata> {
  return screenMetadata('claim.title');
}

/**
 * "This is my place", for a place the API marks `claimable` (no owner yet). One the API does not
 * offer says so instead of a form; the API refuses a claim of it anyway.
 */
export default async function Page({ params }: { params: Promise<{ id: string }> }): Promise<ReactNode> {
  const { id } = await params;
  const loaded = await loadPlace(id);
  const t = createTranslator(await currentLocale());

  return (
    <SignedInScreen path={`/places/${id}/claim`} titleKey="claim.title" back={`/places/${id}`}>
      {!loaded.ok ? (
        <ErrorState failure={loaded.failure} />
      ) : loaded.value.claimable ? (
        <ClaimForm placeId={id} placeName={loaded.value.name ?? ''} />
      ) : (
        <StatusNote>{t('claim.notClaimable')}</StatusNote>
      )}
    </SignedInScreen>
  );
}
