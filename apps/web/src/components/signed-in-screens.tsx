'use client';

import { useT } from '@awez/i18n/react';
import dynamic from 'next/dynamic';
import type { ReactNode } from 'react';

import { Skeleton } from '@/components/skeleton';

/*
 * The signed-in parts of pages a guest also opens (`/requests`, `/bookings`, `/urgent`), each in
 * its own chunk: a guest's page loads none of their code (the query cache, the forms), which
 * keeps it in the first-load budget. A resident's page draws them on the server as before.
 */

function Loading(): ReactNode {
  const t = useT();

  return (
    <div aria-busy="true" className="flex flex-col gap-3">
      <span className="sr-only">{t('state.loading')}</span>
      <Skeleton className="h-12" />
      <Skeleton className="h-32" />
      <Skeleton className="h-32" />
    </div>
  );
}

export const NewUrgentScreen = dynamic(
  () => import('./urgent/new-urgent-screen').then((module) => module.NewUrgentScreen),
  { loading: Loading },
);

export const BookingsScreen = dynamic(
  () => import('./bookings/bookings-screen').then((module) => module.BookingsScreen),
  { loading: Loading },
);

export const RequestsScreen = dynamic(
  () => import('./requests/requests-screen').then((module) => module.RequestsScreen),
  { loading: Loading },
);
