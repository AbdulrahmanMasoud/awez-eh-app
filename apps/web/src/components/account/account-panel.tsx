'use client';

import { useT } from '@awez/i18n/react';
import { LogOut, UserRound } from 'lucide-react';
import { type FormEvent, type ReactNode, useId } from 'react';

import { ErrorState, failureOf } from '@/components/error-state';
import { Skeleton } from '@/components/skeleton';
import { useFakeSignIn, useSession, useSignOut } from '@/lib/session';

/**
 * Who is signed in, with sign-out. The real sign-in screen is task 002; until then the local
 * `fake:<email>` form shows when the server says the fake driver is on.
 */
export function AccountPanel({ fakeSignIn }: { fakeSignIn: boolean }): ReactNode {
  const t = useT();
  const session = useSession();
  const signOut = useSignOut();

  if (session.isPending) {
    return (
      <div aria-busy="true" className="flex flex-col gap-3 rounded-lg bg-card p-5">
        <span className="sr-only">{t('state.loading')}</span>
        <Skeleton className="size-14 rounded-full" />
        <Skeleton className="h-5 w-1/2" />
        <Skeleton className="h-11" />
      </div>
    );
  }

  if (session.isError) {
    return <ErrorState failure={failureOf(session.error)} onRetry={() => void session.refetch()} />;
  }

  if (!session.data.signed_in) {
    return (
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2 rounded-lg bg-card p-5">
          <span className="flex size-14 items-center justify-center rounded-full bg-green-light text-green">
            <UserRound aria-hidden="true" className="size-7" />
          </span>
          <h2 className="text-lg font-bold">{t('account.signedOutTitle')}</h2>
          <p className="text-muted">{t('account.signedOutBody')}</p>
        </div>
        {fakeSignIn ? <FakeSignInForm /> : null}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 rounded-lg bg-card p-5">
      <p className="text-lg font-bold">{t('account.signedInAs', { name: session.data.user?.name ?? '' })}</p>
      {signOut.isError ? (
        <p role="alert" className="text-danger">
          {signOut.error.message || t('state.errorFallback')}
        </p>
      ) : null}
      <button
        type="button"
        disabled={signOut.isPending}
        onClick={() => signOut.mutate()}
        className="flex min-h-11 items-center justify-center gap-2 rounded-md border border-line font-semibold text-danger disabled:opacity-60"
      >
        <LogOut aria-hidden="true" className="size-4.5" />
        {t('account.signOut')}
      </button>
    </div>
  );
}

function FakeSignInForm(): ReactNode {
  const t = useT();
  const signIn = useFakeSignIn();
  const emailId = useId();
  const errorId = useId();

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();

    const email = new FormData(event.currentTarget).get('email');

    if (typeof email === 'string') {
      signIn.mutate(email.trim());
    }
  }

  return (
    <form
      onSubmit={submit}
      noValidate
      className="flex flex-col gap-3 rounded-lg border border-dashed border-line bg-card p-5"
    >
      <h2 className="font-semibold">{t('account.devSignInTitle')}</h2>
      <label htmlFor={emailId} className="text-sm font-medium">
        {t('account.devSignInEmail')}
      </label>
      <input
        id={emailId}
        name="email"
        type="email"
        dir="ltr"
        required
        autoComplete="email"
        aria-invalid={signIn.isError}
        aria-describedby={signIn.isError ? errorId : undefined}
        className="min-h-11 rounded-md border border-line bg-card px-3 text-md"
      />
      {signIn.isError ? (
        <p id={errorId} role="alert" className="text-sm text-danger">
          {signIn.error.message || t('state.errorFallback')}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={signIn.isPending}
        className="min-h-11 rounded-md bg-green px-5 font-semibold text-white disabled:opacity-60"
      >
        {t('account.devSignInAction')}
      </button>
    </form>
  );
}
