import { createTranslator } from '@awez/i18n';
import { SearchX } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { currentLocale } from '@/server/locale';

export default async function NotFound(): Promise<ReactNode> {
  const t = createTranslator(await currentLocale());

  return (
    <section className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
      <SearchX aria-hidden="true" className="size-12 text-muted" />
      <h1 className="text-xl font-bold">{t('state.notFoundTitle')}</h1>
      <p className="text-muted">{t('state.notFoundBody')}</p>
      <Link href="/" className="flex min-h-11 items-center rounded-md bg-green px-5 font-semibold text-white">
        {t('state.backHome')}
      </Link>
    </section>
  );
}
