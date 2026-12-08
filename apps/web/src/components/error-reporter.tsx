'use client';

import { useEffect } from 'react';

import { reportError } from '@/lib/report-error';

/** Listens for the page's uncaught errors and rejected promises (`lib/report-error.ts`). */
export function ErrorReporter(): null {
  useEffect(() => {
    const onError = (event: ErrorEvent): void => {
      reportError('error', event.error ?? event.message);
    };
    const onRejection = (event: PromiseRejectionEvent): void => {
      reportError('rejection', event.reason);
    };

    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);

    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
    };
  }, []);

  return null;
}
