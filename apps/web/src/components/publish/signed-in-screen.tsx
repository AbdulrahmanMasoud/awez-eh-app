import { type MessageKey, createTranslator } from '@awez/i18n';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { ApiProvider } from '@/components/api-provider';
import { SignedIn } from '@/components/signed-in';
import { PageHeader } from '@/components/ui/page-header';
import { requireSession } from '@/server/guard';
import { currentLocale } from '@/server/locale';

/** A signed-in screen's title, kept out of search engines. */
export async function screenMetadata(titleKey: MessageKey): Promise<Metadata> {
  return { title: createTranslator(await currentLocale())(titleKey), robots: { index: false } };
}

/**
 * The frame of a publishing screen: the visitor must be signed in (sent to sign in and back
 * here otherwise), a header with the way back, and the client's API for what is inside.
 */
export async function SignedInScreen({
  path,
  titleKey,
  back,
  children,
}: {
  path: string;
  titleKey: MessageKey;
  back: string;
  children: ReactNode;
}): Promise<ReactNode> {
  await requireSession(path);

  const locale = await currentLocale();

  return (
    <div className="flex flex-col">
      <PageHeader title={createTranslator(locale)(titleKey)} back={back} locale={locale} />
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 p-4.5">
        <ApiProvider>
          <SignedIn>{children}</SignedIn>
        </ApiProvider>
      </div>
    </div>
  );
}
