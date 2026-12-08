import { createTranslator } from '@awez/i18n';
import { WifiOff } from 'lucide-react';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { currentLocale } from '@/server/locale';

export async function generateMetadata(): Promise<Metadata> {
  return { title: createTranslator(await currentLocale())('state.offlineTitle'), robots: { index: false } };
}

/** What the service worker shows for a page it could not fetch and has no copy of. */
export default async function Offline(): Promise<ReactNode> {
  const t = createTranslator(await currentLocale());

  return (
    <section className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
      <WifiOff aria-hidden="true" className="size-12 text-muted" />
      <h1 className="text-xl font-bold">{t('state.offlineTitle')}</h1>
      <p className="text-muted">{t('state.offlineBody')}</p>
      {/* A full load, not a client transition: it asks the network again. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- see the line above */}
      <a href="/" className="flex min-h-11 items-center rounded-md bg-green px-5 font-semibold text-white">
        {t('state.retry')}
      </a>
    </section>
  );
}
