import { createTranslator } from '@awez/i18n';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { ApiProvider } from '@/components/api-provider';
import { PhoneFlow } from '@/components/phone/phone-flow';
import { SignedIn } from '@/components/signed-in';
import { PageHeader } from '@/components/ui/page-header';
import { safeNext, withNext } from '@/lib/next-path';
import { requireSession } from '@/server/guard';
import { currentLocale } from '@/server/locale';

export async function generateMetadata(): Promise<Metadata> {
  return { title: createTranslator(await currentLocale())('phone.title') };
}

export default async function Phone({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}): Promise<ReactNode> {
  const next = safeNext((await searchParams).next);

  await requireSession(withNext('/me/phone', next));

  const locale = await currentLocale();

  return (
    <div className="flex flex-col">
      <PageHeader title={createTranslator(locale)('phone.title')} back={next ?? '/me'} locale={locale} />
      <div className="p-4.5">
        <ApiProvider>
          <SignedIn>
            <PhoneFlow onward={next ?? '/me'} />
          </SignedIn>
        </ApiProvider>
      </div>
    </div>
  );
}
