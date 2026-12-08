import { createTranslator } from '@awez/i18n';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { ComingSoon } from '@/components/coming-soon';
import { currentLocale } from '@/server/locale';

/** "A craftsman in 30 minutes" is built with bookings (task 006); the home card already leads here. */
export async function generateMetadata(): Promise<Metadata> {
  return { title: createTranslator(await currentLocale())('home.urgentTitle'), robots: { index: false } };
}

export default function Page(): ReactNode {
  return <ComingSoon titleKey="home.urgentTitle" />;
}
