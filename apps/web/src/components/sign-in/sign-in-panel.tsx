'use client';

import { useT } from '@awez/i18n/react';
import { useRouter } from 'next/navigation';
import { type ReactNode, useEffect, useState } from 'react';

import { ErrorNote } from '@/components/ui/notice';
import { afterSignIn } from '@/lib/next-path';
import type { Session } from '@/lib/session';
import { useFakeSignIn, useGoogleSignIn } from '@/lib/sign-in';

import { FakeSignInForm } from './fake-sign-in-form';
import { GoogleButton } from './google-button';
import { PhoneSignIn } from './phone-sign-in';

interface SignInPanelProps {
  /** Empty when Google sign-in is not configured here. */
  readonly googleClientId: string;
  readonly fakeSignIn: boolean;
  /** Where the resident was going, already checked to be a path of this site. */
  readonly next: string | null;
  /** The ways in the API turns on (`app/config`'s `sign_in`): a method that is off is not shown. */
  readonly methods: { readonly google: boolean; readonly phone: boolean };
  /** How the API confirms numbers now (`app/config`'s `phone_confirmation`). */
  readonly phoneMethod: string;
}

/**
 * The ways in that the API turned on: the mobile number first (the approved design), then
 * Google where it is on and has a client id here, and the local test form where the server
 * allows it.
 */
export function SignInPanel({ googleClientId, fakeSignIn, next, methods, phoneMethod }: SignInPanelProps): ReactNode {
  const t = useT();
  const router = useRouter();
  const google = useGoogleSignIn();
  const fake = useFakeSignIn();
  const [phoneSession, setPhoneSession] = useState<Session | null>(null);
  const session = google.session ?? fake.session ?? phoneSession;
  const showGoogle = methods.google && googleClientId !== '';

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
      {methods.phone ? <PhoneSignIn method={phoneMethod} onSession={setPhoneSession} /> : null}
      {methods.phone && showGoogle ? <Or /> : null}
      {google.error ? <ErrorNote>{google.error.message || t('state.errorFallback')}</ErrorNote> : null}
      {showGoogle ? <GoogleButton clientId={googleClientId} onCredential={google.signIn} /> : null}
      {!methods.phone && !showGoogle && !fakeSignIn ? <ErrorNote>{t('signIn.notConfigured')}</ErrorNote> : null}
      {fakeSignIn ? <FakeSignInForm signIn={fake} /> : null}
    </div>
  );
}

function Or(): ReactNode {
  const t = useT();

  return (
    <div className="flex items-center gap-3 text-sm text-muted">
      <span aria-hidden="true" className="h-px flex-1 bg-line" />
      {t('signIn.or')}
      <span aria-hidden="true" className="h-px flex-1 bg-line" />
    </div>
  );
}
