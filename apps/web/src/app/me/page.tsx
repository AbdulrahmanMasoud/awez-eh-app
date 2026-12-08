import { createTranslator } from '@awez/i18n';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { ApiProvider } from '@/components/api-provider';
import { AccountPanel } from '@/components/account/account-panel';
import { LanguageSwitch } from '@/components/language-switch';
import { serverConfig } from '@/config';
import { currentLocale } from '@/server/locale';

export async function generateMetadata(): Promise<Metadata> {
  return { title: createTranslator(await currentLocale())('nav.account') };
}

export default async function Me(): Promise<ReactNode> {
  const t = createTranslator(await currentLocale());

  return (
    <div className="flex flex-col gap-4 p-4.5">
      <h1 className="text-xl font-bold">{t('nav.account')}</h1>
      <ApiProvider>
        <AccountPanel fakeSignIn={serverConfig().fakeSignIn} />
      </ApiProvider>
      <div className="rounded-lg bg-card p-5">
        <LanguageSwitch />
      </div>
    </div>
  );
}
