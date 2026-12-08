'use client';

import type { ReactNode } from 'react';

import { ErrorState } from '@/components/error-state';
import { useOnline } from '@/lib/use-online';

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
