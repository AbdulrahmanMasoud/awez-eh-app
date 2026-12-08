import { createTranslator } from '@awez/i18n';
import { Siren } from 'lucide-react';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { ApiProvider } from '@/components/api-provider';
import { screenMetadata } from '@/components/publish/signed-in-screen';
import { SignedIn } from '@/components/signed-in';
import { LinkButton } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { NewUrgent } from '@/components/urgent/urgent-form';
import { withNext } from '@/lib/next-path';
import { currentLocale } from '@/server/locale';
import { sessionToken } from '@/server/session';

export function generateMetadata(): Promise<Metadata> {
  return screenMetadata('urgent.title');
}

/**
 * "A craftsman in 30 minutes" (BUILD_PLAN W6). The home card leads here for everyone, so a guest
 * is told how it works and asked to sign in; a resident writes the request.
 */
export default async function Page(): Promise<ReactNode> {
  const locale = await currentLocale();
  const t = createTranslator(locale);
  const signedIn = (await sessionToken()) !== null;

  return (
    <div className="flex flex-col">
      <PageHeader title={t('urgent.title')} back="/" locale={locale} />
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 p-4.5">
        {signedIn ? (
          <ApiProvider>
            <SignedIn>
              <NewUrgent />
            </SignedIn>
          </ApiProvider>
        ) : (
          <section className="flex flex-col items-center gap-3 rounded-xl bg-card p-6 text-center">
            <Siren aria-hidden="true" className="size-10 text-orange" />
            <h2 className="text-lg font-bold">{t('urgent.guestTitle')}</h2>
            <p className="text-muted">{t('urgent.guestBody')}</p>
            <LinkButton href={withNext('/sign-in', '/urgent')}>{t('bookings.guestSignIn')}</LinkButton>
          </section>
        )}
      </div>
    </div>
  );
}
