import { createTranslator } from '@awez/i18n';
import { ClipboardList, Plus } from 'lucide-react';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { ApiProvider } from '@/components/api-provider';
import { screenMetadata } from '@/components/publish/signed-in-screen';
import { OpenFilters, RequestList, RequestTabs } from '@/components/requests/request-lists';
import { SignedIn } from '@/components/signed-in';
import { LinkButton } from '@/components/ui/button';
import { withNext } from '@/lib/next-path';
import { openFiltersOf, requestTabOf, requestsPath } from '@/lib/requests/tabs';
import { currentLocale } from '@/server/locale';
import { sessionToken } from '@/server/session';

export function generateMetadata(): Promise<Metadata> {
  return screenMetadata('requests.title');
}

type Param = string | string[] | undefined;

/**
 * The requests (BUILD_PLAN W5). Every list needs an account, so a guest is told what requests
 * are and asked to sign in; a resident sees the tabs, each with its own address.
 */
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ tab?: Param; area?: Param; district?: Param; q?: Param }>;
}): Promise<ReactNode> {
  const params = await searchParams;
  const tab = requestTabOf(params.tab);
  const filters = openFiltersOf(params);
  const t = createTranslator(await currentLocale());
  const signedIn = (await sessionToken()) !== null;

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 p-4.5">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-bold">{t('requests.title')}</h1>
        <LinkButton href="/requests/new" className="min-h-11 px-3.5 text-sm">
          <Plus aria-hidden="true" className="size-4.5" />
          {t('requests.newRequest')}
        </LinkButton>
      </header>
      {signedIn ? (
        <ApiProvider>
          <SignedIn>
            <RequestTabs current={tab} />
            {tab === 'open' ? <OpenFilters filters={filters} /> : null}
            <RequestList kind={tab} filters={tab === 'open' ? filters : {}} />
          </SignedIn>
        </ApiProvider>
      ) : (
        <section className="flex flex-col items-center gap-3 rounded-xl bg-card p-6 text-center">
          <ClipboardList aria-hidden="true" className="size-10 text-green" />
          <h2 className="text-lg font-bold">{t('requests.guestTitle')}</h2>
          <p className="text-muted">{t('requests.guestBody')}</p>
          <LinkButton href={withNext('/sign-in', requestsPath(tab, filters))}>{t('requests.guestSignIn')}</LinkButton>
          <LinkButton look="outline" href="/requests/new">
            {t('requests.write')}
          </LinkButton>
        </section>
      )}
    </div>
  );
}
