'use client';

import { useT } from '@awez/i18n/react';
import { useRouter } from 'next/navigation';
import { type ReactNode, useEffect } from 'react';

import { ErrorNote } from '@/components/ui/notice';
import { afterSignIn } from '@/lib/next-path';
import { useFakeSignIn, useGoogleSignIn } from '@/lib/sign-in';

import { FakeSignInForm } from './fake-sign-in-form';
import { GoogleButton } from './google-button';

interface SignInPanelProps {
  /** Empty when Google sign-in is not configured here. */
  readonly googleClientId: string;
  readonly fakeSignIn: boolean;
  /** Where the resident was going, already checked to be a path of this site. */
  readonly next: string | null;
}

/** The ways in: Google, and the local test form where the server allows it. */
export function SignInPanel({ googleClientId, fakeSignIn, next }: SignInPanelProps): ReactNode {
  const t = useT();
  const router = useRouter();
  const google = useGoogleSignIn();
  const fake = useFakeSignIn();
  const session = google.session ?? fake.session;

  useEffect(() => {
    if (session?.signed_in === true) {
      router.replace(afterSignIn(session, next));
    }
  }, [session, next, router]);

  if (session?.signed_in === true || google.isPending) {
    return (
      <p role="status" className="rounded-lg bg-card p-5 text-center text-muted">
        {t('signIn.working')}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {google.error ? <ErrorNote>{google.error.message || t('state.errorFallback')}</ErrorNote> : null}
      {googleClientId !== '' ? <GoogleButton clientId={googleClientId} onCredential={google.signIn} /> : null}
      {googleClientId === '' && !fakeSignIn ? <ErrorNote>{t('signIn.notConfigured')}</ErrorNote> : null}
      {fakeSignIn ? <FakeSignInForm signIn={fake} /> : null}
    </div>
  );
}
