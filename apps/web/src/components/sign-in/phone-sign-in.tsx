'use client';

import { type PhoneSignInStart, isApiError } from '@awez/api';
import { useI18n } from '@awez/i18n/react';
import { formatPhone, normalizeEgyptianMobile, toWesternDigits } from '@awez/logic';
import { MessageCircle } from 'lucide-react';
import { type FormEvent, type ReactNode, useCallback, useState } from 'react';

import { CodeProblem, useExpired, usePoll } from '@/components/phone/phone-parts';
import { Button, buttonClass } from '@/components/ui/button';
import { ErrorNote } from '@/components/ui/notice';
import { TextField } from '@/components/ui/text-field';
import type { Session } from '@/lib/session';
import { useClaimPhoneSignIn, useStartPhoneSignIn, useVerifyPhoneSignIn } from '@/lib/sign-in';

/**
 * The typed value of a field of the submitted form. Plain forms here, not React Hook Form with
 * Zod: the sign-in screen is a public page under the first-load budget, which those two would
 * break (DECISIONS 120). The rules are the shared schemas' own (`@awez/logic`).
 */
function typed(event: FormEvent<HTMLFormElement>, name: string): string {
  const field = event.currentTarget.elements.namedItem(name);

  return field instanceof HTMLInputElement ? field.value : '';
}

/** A sign-in the API opened, with the number it is for. */
type Open = PhoneSignInStart & { readonly phone: string };

interface PhoneSignInProps {
  /** How the API confirms numbers now (`app/config`): only the words of the first step follow it. */
  readonly method: string;
  /** The session the server started, once it has. */
  readonly onSession: (session: Session) => void;
}

/**
 * Signing in with a mobile number, the approved design's two steps: the number, then a code;
 * or, when the API answers `whatsapp`, a ready message whose arrival we wait for. Every call
 * goes to the site's own routes, which keep the token in the httpOnly cookie.
 */
export function PhoneSignIn({ method, onSession }: PhoneSignInProps): ReactNode {
  const [open, setOpen] = useState<Open | null>(null);

  if (open === null) {
    return <Start method={method} onOpen={setOpen} />;
  }

  return 'challenge_id' in open && open.challenge_id !== undefined ? (
    <WhatsappWait open={open} challengeId={open.challenge_id} onSession={onSession} onRestart={() => setOpen(null)} />
  ) : (
    <CodeEntry open={open} onSession={onSession} onRestart={() => setOpen(null)} />
  );
}

function Start({ method, onOpen }: { method: string; onOpen: (open: Open) => void }): ReactNode {
  const { t } = useI18n();
  const start = useStartPhoneSignIn();
  const [invalid, setInvalid] = useState(false);
  const whatsapp = method === 'whatsapp';

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();

    const phone = normalizeEgyptianMobile(typed(event, 'phone'));

    setInvalid(phone === null);

    if (phone !== null) {
      start.call({ phone }, (answer) => onOpen({ ...answer, phone }));
    }
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h3 className="text-lg font-bold">{t('signIn.phoneTitle')}</h3>
        <p className="text-muted">{t(whatsapp ? 'signIn.phoneBodyWhatsapp' : 'signIn.phoneBodyCode')}</p>
      </div>
      <TextField
        name="phone"
        label={t('phone.label')}
        type="tel"
        inputMode="tel"
        dir="ltr"
        autoComplete="tel-national"
        placeholder={t('phone.placeholder')}
        inputClassName="text-end text-lg tracking-wide"
        error={invalid ? t('form.phoneInvalid') : undefined}
      />
      {start.error ? <ErrorNote>{start.error.message || t('state.errorFallback')}</ErrorNote> : null}
      <Button type="submit" disabled={start.isPending}>
        {t(whatsapp ? 'phone.continueWhatsapp' : 'phone.send')}
      </Button>
    </form>
  );
}

function CodeEntry({
  open,
  onSession,
  onRestart,
}: {
  open: Open & { length?: number };
  onSession: (session: Session) => void;
  onRestart: () => void;
}): ReactNode {
  const { t } = useI18n();
  const verify = useVerifyPhoneSignIn();
  const [invalid, setInvalid] = useState(false);
  const length = open.length ?? 6;
  const expired = useExpired(open.expires_at) || verify.error?.code === 'verification_code_expired';

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();

    const code = toWesternDigits(typed(event, 'code')).replace(/\s/g, '');
    const wrongShape = !new RegExp(`^\\d{${length}}$`).test(code);

    setInvalid(wrongShape);

    if (!wrongShape) {
      verify.call({ phone: open.phone, code }, onSession);
    }
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h3 className="text-lg font-bold">{t('phone.codeTitle')}</h3>
        <p className="text-muted">
          {t('signIn.codeBody', { length })} <span dir="ltr">{formatPhone(open.phone)}</span>
        </p>
      </div>
      <TextField
        name="code"
        label={t('phone.codeLabel')}
        hideLabel
        inputMode="numeric"
        dir="ltr"
        autoComplete="one-time-code"
        maxLength={length + 2}
        inputClassName="text-center text-2xl tracking-[0.4em]"
        error={invalid ? t('form.codeLength') : undefined}
      />
      {verify.error ? <CodeProblem error={verify.error} /> : null}
      {expired ? null : (
        <Button type="submit" disabled={verify.isPending || verify.isSuccess}>
          {t('phone.confirm')}
        </Button>
      )}
      <Button look={expired ? 'primary' : 'quiet'} onClick={onRestart}>
        {t(expired ? 'phone.newCode' : 'phone.changeNumber')}
      </Button>
    </form>
  );
}

function WhatsappWait({
  open,
  challengeId,
  onSession,
  onRestart,
}: {
  open: Open & { link?: string };
  challengeId: string;
  onSession: (session: Session) => void;
  onRestart: () => void;
}): ReactNode {
  const { t } = useI18n();
  const claim = useClaimPhoneSignIn();
  const [refused, setRefused] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const expired = useExpired(open.expires_at) || refused;

  const ask = useCallback(() => {
    claim(challengeId).then(
      (session) => {
        if (session.signed_in) {
          setSignedIn(true);
          onSession(session);
        }
      },
      // The API forgets a challenge that expired or was used: start again. A dropped connection
      // is not an answer: the next look may reach it.
      (error: unknown) => {
        if (isApiError(error) && error.status === 422) {
          setRefused(true);
        }
      },
    );
  }, [claim, challengeId, onSession]);

  usePoll(ask, expired || signedIn);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h3 className="text-lg font-bold">{t('phone.whatsappTitle')}</h3>
        <p className="text-muted">{t('signIn.whatsappBody')}</p>
      </div>
      {expired ? (
        <ErrorNote>{t('phone.expired')}</ErrorNote>
      ) : (
        <>
          <a href={open.link} target="_blank" rel="noopener noreferrer" className={buttonClass('primary')}>
            <MessageCircle aria-hidden="true" className="size-5" />
            {t('phone.openWhatsapp')}
          </a>
          <p role="status" className="text-center text-muted">
            {t('phone.waiting')}
          </p>
        </>
      )}
      <Button look={expired ? 'primary' : 'quiet'} onClick={onRestart}>
        {t(expired ? 'phone.restart' : 'phone.changeNumber')}
      </Button>
    </div>
  );
}
