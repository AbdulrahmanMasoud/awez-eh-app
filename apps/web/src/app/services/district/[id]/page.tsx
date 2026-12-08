import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { type DistrictPageProps, ListPage, listMetadata } from '@/server/list-page';

export async function generateMetadata(props: DistrictPageProps): Promise<Metadata> {
  return listMetadata('services', props, (await props.params).id);
}

export default async function Page(props: DistrictPageProps): Promise<ReactNode> {
  return ListPage({ area: 'services', props, districtId: (await props.params).id });
}
