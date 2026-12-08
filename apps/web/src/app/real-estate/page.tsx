import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { ListPage, type ListPageProps, listMetadata } from '@/server/list-page';

export function generateMetadata(props: ListPageProps): Promise<Metadata> {
  return listMetadata('real-estate', props);
}

export default function Page(props: ListPageProps): Promise<ReactNode> {
  return ListPage({ area: 'real-estate', props });
}
