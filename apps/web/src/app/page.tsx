import type { ReactNode } from 'react';

import { Hero } from '@/components/home/hero';
import { HomeSections } from '@/components/home/home-sections';
import { currentLocale } from '@/server/locale';

export default async function Home(): Promise<ReactNode> {
  return (
    <>
      <Hero locale={await currentLocale()} now={new Date()} />
      <HomeSections />
    </>
  );
}
