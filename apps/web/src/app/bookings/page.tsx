import { createTranslator } from '@awez/i18n';
import { CalendarDays } from 'lucide-react';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { ApiProvider } from '@/components/api-provider';
import { BookingList, BookingTabs } from '@/components/bookings/booking-lists';
import { screenMetadata } from '@/components/publish/signed-in-screen';
import { SignedIn } from '@/components/signed-in';
import { LinkButton } from '@/components/ui/button';
import { bookingTabOf, bookingsPath } from '@/lib/bookings/tabs';
import { withNext } from '@/lib/next-path';
import { currentLocale } from '@/server/locale';
import { sessionToken } from '@/server/session';

export function generateMetadata(): Promise<Metadata> {
  return screenMetadata('bookings.title');
}

/**
 * The bookings (BUILD_PLAN W6): the account's own and the ones asked of it, each tab with its
 * own address. A guest is told what is here and asked to sign in.
 */
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[] }>;
}): Promise<ReactNode> {
  const tab = bookingTabOf((await searchParams).tab);
  const t = createTranslator(await currentLocale());
  const signedIn = (await sessionToken()) !== null;

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 p-4.5">
      <h1 className="text-xl font-bold">{t('bookings.title')}</h1>
      {signedIn ? (
        <ApiProvider>
          <SignedIn>
            <BookingTabs current={tab} />
            <BookingList kind={tab} />
          </SignedIn>
        </ApiProvider>
      ) : (
        <section className="flex flex-col items-center gap-3 rounded-xl bg-card p-6 text-center">
          <CalendarDays aria-hidden="true" className="size-10 text-green" />
          <h2 className="text-lg font-bold">{t('bookings.guestTitle')}</h2>
          <p className="text-muted">{t('bookings.guestBody')}</p>
          <LinkButton href={withNext('/sign-in', bookingsPath(tab))}>{t('bookings.guestSignIn')}</LinkButton>
        </section>
      )}
    </div>
  );
}
