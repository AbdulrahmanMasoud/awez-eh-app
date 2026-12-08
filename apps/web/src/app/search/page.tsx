import { createTranslator } from '@awez/i18n';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { ComingSoon } from '@/components/coming-soon';
import { currentLocale } from '@/server/locale';

export async function generateMetadata(): Promise<Metadata> {
  return { title: createTranslator(await currentLocale())('home.searchLabel') };
}

export default function Page(): ReactNode {
  return <ComingSoon titleKey="home.searchLabel" />;
}
