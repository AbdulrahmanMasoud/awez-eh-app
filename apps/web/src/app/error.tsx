'use client';

import dynamic from 'next/dynamic';
import type { ReactNode } from 'react';

import { useOnline } from '@/lib/use-online';

// This file is in every page's first load; the error state itself is fetched only when a screen
// fails (the service worker keeps it for offline use), so public pages stay within their budget.
const ErrorState = dynamic(async () => (await import('@/components/error-state')).ErrorState);

/**
 * A screen that failed to draw: the error state with "try again" (Next.js's `retry` asks the
 * server again), never a blank page. The thrown error's text is not shown: from the server it is
 * a generic message, and from the client it is not for residents.
 */
export default function ErrorPage({ retry }: { error: unknown; retry: () => void }): ReactNode {
  const online = useOnline();

  return (
    <div className="p-4.5">
      <ErrorState failure={{ message: '', unreachable: !online }} onRetry={retry} />
    </div>
  );
}
