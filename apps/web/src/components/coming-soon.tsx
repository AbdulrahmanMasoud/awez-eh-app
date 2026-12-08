import { type MessageKey, createTranslator } from '@awez/i18n';
import { Hammer } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { currentLocale } from '@/server/locale';

/** A place of the navigation whose screens a later step builds: it says so and leads back. */
export async function ComingSoon({ titleKey }: { titleKey: MessageKey }): Promise<ReactNode> {
  const t = createTranslator(await currentLocale());

  return (
    <section className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
      <span className="flex size-16 items-center justify-center rounded-full bg-green-light text-green">
        <Hammer aria-hidden="true" className="size-8" />
      </span>
      <h1 className="text-xl font-bold">{t(titleKey)}</h1>
      <p className="text-muted">{t('state.comingBody')}</p>
      <Link href="/" className="flex min-h-11 items-center rounded-md bg-green px-5 font-semibold text-white">
        {t('state.backHome')}
      </Link>
    </section>
  );
}
