'use client';

import { type ReactNode, useEffect, useState } from 'react';

import { type Toast, toastEvent } from '@/lib/toast';

const SHOWN_MS = 4000;

/**
 * Where a small action says how it went ("saved to favorites", the API's refusal): one live
 * region for the page, read out by a screen reader and gone after a few seconds.
 */
export function Toaster(): ReactNode {
  const [toast, setToast] = useState<Toast | null>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;

    function show(event: Event): void {
      setToast((event as CustomEvent<Toast>).detail);
      clearTimeout(timer);
      timer = setTimeout(() => setToast(null), SHOWN_MS);
    }

    window.addEventListener(toastEvent, show);

    return () => {
      window.removeEventListener(toastEvent, show);
      clearTimeout(timer);
    };
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-28 z-30 flex justify-center px-4"
    >
      {toast !== null && (
        <p
          className={`max-w-md rounded-md px-4 py-3 text-sm font-semibold text-white shadow-lg ${
            toast.tone === 'ok' ? 'bg-ink' : 'bg-danger'
          }`}
        >
          {toast.message}
        </p>
      )}
    </div>
  );
}
