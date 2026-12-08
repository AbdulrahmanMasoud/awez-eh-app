'use client';

import type { ReactNode } from 'react';

import { ApiProvider } from '@/components/api-provider';
import { SignedIn } from '@/components/signed-in';

import { NewUrgent } from './urgent-form';

/** The signed-in part of `/urgent`, loaded only for a resident (`signed-in-screens.tsx`). */
export function NewUrgentScreen(): ReactNode {
  return (
    <ApiProvider>
      <SignedIn>
        <NewUrgent />
      </SignedIn>
    </ApiProvider>
  );
}
