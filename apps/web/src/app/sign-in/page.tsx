import { createTranslator } from '@awez/i18n';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { ErrorState } from '@/components/error-state';
import { SignInPanel } from '@/components/sign-in/sign-in-panel';
import { PageHeader } from '@/components/ui/page-header';
import { serverConfig } from '@/config';
import { safeNext } from '@/lib/next-path';
import { loadHome } from '@/server/home';
import { currentLocale } from '@/server/locale';
import { sessionToken } from '@/server/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: createTranslator(await currentLocale())('account.signIn'), robots: { index: false } };
}

export default async function SignIn({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}): Promise<ReactNode> {
  const next = safeNext((await searchParams).next);

  if ((await sessionToken()) !== null) {
    redirect(next ?? '/me');
  }

  const locale = await currentLocale();
  const t = createTranslator(locale);
  const { googleClientId, fakeSignIn } = serverConfig();
  // Which ways in are on is the API's to say (`app/config`); the same answer the home page reads.
  const home = await loadHome(locale);
  const methods = home.ok
    ? { google: home.config.sign_in?.google ?? false, phone: home.config.sign_in?.phone ?? false }
    : { google: false, phone: false };
  const google = methods.google && googleClientId !== '';
  const body = methods.phone ? (google ? 'signIn.bodyBoth' : 'signIn.bodyPhone') : 'signIn.body';

  return (
    <div className="flex flex-col">
      <PageHeader title={t('account.signIn')} back={next ?? '/'} locale={locale} />
      <div className="flex flex-col gap-5 p-4.5">
        <p aria-hidden="true" className="text-2xl font-bold text-green">
          {t('app.name')}
          <span className="text-yellow">{t('app.mark')}</span>
        </p>
        <div className="flex flex-col gap-1">
          <h2 className="text-xl font-bold">{t('signIn.title')}</h2>
          <p className="text-muted">{t(body)}</p>
        </div>
        {home.ok ? (
          <SignInPanel
            googleClientId={googleClientId}
            fakeSignIn={fakeSignIn}
            next={next}
            methods={methods}
            phoneMethod={home.config.phone_confirmation ?? 'code'}
          />
        ) : (
          <ErrorState failure={home} />
        )}
        <p className="text-center text-sm text-muted">
          {t('signIn.termsLead')}{' '}
          <Link href="/terms" className="font-semibold text-green underline">
            {t('legal.terms.title')}
          </Link>
          {t('signIn.termsAnd')}
          <Link href="/privacy" className="font-semibold text-green underline">
            {t('legal.privacy.title')}
          </Link>
        </p>
      </div>
    </div>
  );
}
