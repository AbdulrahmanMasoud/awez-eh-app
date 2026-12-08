import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { LegalPage, legalMetadata } from '@/components/legal-page';
import { currentLocale } from '@/server/locale';

export async function generateMetadata(): Promise<Metadata> {
  return legalMetadata('about', await currentLocale());
}

export default async function Page(): Promise<ReactNode> {
  return <LegalPage name="about" locale={await currentLocale()} />;
}
