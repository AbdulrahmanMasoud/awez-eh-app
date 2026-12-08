'use client';

import { useEffect } from 'react';

/**
 * Registers the service worker of a production build (`public/sw.js`, built by Serwist). One
 * call instead of Serwist's window library, which `next.config.ts` keeps out of every page.
 */
export function ServiceWorker(): null {
  useEffect(() => {
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
      void navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => undefined);
    }
  }, []);

  return null;
}
