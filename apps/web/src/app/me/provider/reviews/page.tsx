import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { ProviderReviewsScreen } from '@/components/provider-mode/provider-reviews';
import { SignedInScreen } from '@/components/publish/signed-in-screen';
import { screenMetadata } from '@/server/screen-metadata';

export function generateMetadata(): Promise<Metadata> {
  return screenMetadata('myReviews.title');
}

/** The craftsman's reviews, each with its reply. */
export default function Page(): ReactNode {
  return (
    <SignedInScreen path="/me/provider/reviews" titleKey="myReviews.title" back="/me/provider">
      <ProviderReviewsScreen />
    </SignedInScreen>
  );
}
