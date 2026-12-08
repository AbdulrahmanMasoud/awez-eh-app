'use client';

import { useT } from '@awez/i18n/react';
import { usePathname, useRouter } from 'next/navigation';
import { type ReactNode, useEffect } from 'react';

import { ErrorState, failureOf } from '@/components/error-state';
import { Skeleton } from '@/components/skeleton';
import { withNext } from '@/lib/next-path';
import { useKeepPushToken } from '@/lib/push/use-push';
import { useSession } from '@/lib/session';

/**
 * Around a screen that belongs to an account. The page's server check lets through any cookie;
 * this is where a session the API no longer accepts is noticed (the session route drops its
 * cookie) and the resident is sent to sign in, to come back here afterwards.
 */
export function SignedIn({ children }: { children: ReactNode }): ReactNode {
  const t = useT();
  const router = useRouter();
  const pathname = usePathname();
  const session = useSession();
  const signedOut = session.data?.signed_in === false;

  useKeepPushToken();

  useEffect(() => {
    if (signedOut) {
      router.replace(withNext('/sign-in', pathname));
    }
  }, [signedOut, pathname, router]);

  // Offline, the session kept from last time lets the screen show its last data.
  if (session.isError && (session.data === undefined || session.error.isGone)) {
    return <ErrorState failure={failureOf(session.error)} onRetry={() => void session.refetch()} />;
  }

  if (session.isPending || signedOut) {
    return (
      <div aria-busy="true" className="flex flex-col gap-3">
        <span className="sr-only">{t('state.loading')}</span>
        <Skeleton className="h-24" />
        <Skeleton className="h-12" />
        <Skeleton className="h-12" />
      </div>
    );
  }

  return children;
}
