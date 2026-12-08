'use client';

import type { OpenRequestFilters, RequestListKind } from '@awez/api/react';
import type { ReactNode } from 'react';

import { ApiProvider } from '@/components/api-provider';
import { SignedIn } from '@/components/signed-in';

import { OpenFilters, RequestList, RequestTabs } from './request-lists';

/** The signed-in part of `/requests`, loaded only for a resident (`signed-in-screens.tsx`). */
export function RequestsScreen({ tab, filters }: { tab: RequestListKind; filters: OpenRequestFilters }): ReactNode {
  return (
    <ApiProvider>
      <SignedIn>
        <RequestTabs current={tab} />
        {tab === 'open' ? <OpenFilters filters={filters} /> : null}
        <RequestList kind={tab} filters={tab === 'open' ? filters : {}} />
      </SignedIn>
    </ApiProvider>
  );
}
