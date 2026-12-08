'use client';

import { useT } from '@awez/i18n/react';
import { type FormEvent, type ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import type { SignIn } from '@/lib/sign-in';

/** Local development only: signs in as `fake:<email>` against a backend with its fake driver. */
export function FakeSignInForm({ signIn }: { signIn: SignIn }): ReactNode {
  const t = useT();

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();

    const email = event.currentTarget.elements.namedItem('email');

    if (email instanceof HTMLInputElement) {
      signIn.signIn(email.value.trim());
    }
  }

  return (
    <form
      onSubmit={submit}
      noValidate
      className="flex flex-col gap-3 rounded-lg border border-dashed border-line bg-card p-5"
    >
      <h2 className="font-semibold">{t('account.devSignInTitle')}</h2>
      <TextField
        label={t('account.devSignInEmail')}
        name="email"
        type="email"
        dir="ltr"
        required
        autoComplete="email"
        error={signIn.error ? signIn.error.message || t('state.errorFallback') : undefined}
      />
      <Button type="submit" disabled={signIn.isPending}>
        {t('account.devSignInAction')}
      </Button>
    </form>
  );
}
