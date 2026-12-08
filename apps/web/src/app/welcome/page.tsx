import { createTranslator } from '@awez/i18n';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { ApiProvider } from '@/components/api-provider';
import { WelcomeFlow } from '@/components/welcome/welcome-flow';
import { safeNext } from '@/lib/next-path';
import { currentLocale } from '@/server/locale';

export async function generateMetadata(): Promise<Metadata> {
  return { title: createTranslator(await currentLocale())('app.tagline'), robots: { index: false } };
}

export default async function Welcome({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}): Promise<ReactNode> {
  return (
    <ApiProvider>
      <WelcomeFlow next={safeNext((await searchParams).next)} />
    </ApiProvider>
  );
}
