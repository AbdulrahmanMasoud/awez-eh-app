'use client';

import type { ApiError, PhoneConfirmationStart } from '@awez/api';
import { useAppConfig, useStartPhoneConfirmation } from '@awez/api/react';
import { useI18n } from '@awez/i18n/react';
import { type CodeValues, type PhoneValues, codeSchema, formatPhone, parseInstant, phoneSchema } from '@awez/logic';
import { CircleCheck, MessageCircle } from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';

import { ErrorState, failureOf } from '@/components/error-state';
import { Skeleton } from '@/components/skeleton';
import { Button, LinkButton, buttonClass } from '@/components/ui/button';
import { ErrorNote } from '@/components/ui/notice';
import { TextField } from '@/components/ui/text-field';
import { useConfirmPhoneCode } from '@/lib/account';
import { zodResolver } from '@/lib/form';
import { useSession } from '@/lib/session';
import { useFieldMessage } from '@/lib/use-field-message';

/** How often the screen asks whether the WhatsApp message arrived. */
const pollEvery = 3000;

/** A confirmation the API opened, with the number it is for. */
type Open = PhoneConfirmationStart & { readonly phone: string };

/**
 * Confirming a mobile number, the way the API says (`method`): a ready WhatsApp message whose
 * arrival we wait for, or a typed code. `onward` is where to go when it is done or left for later.
 */
export function PhoneFlow({ onward }: { onward: string }): ReactNode {
  const { locale, t } = useI18n();
  const session = useSession();
  const config = useAppConfig(locale);
  const [open, setOpen] = useState<Open | null>(null);

  if (session.isPending || config.isPending) {
    return (
      <div aria-busy="true" className="flex flex-col gap-3">
        <span className="sr-only">{t('state.loading')}</span>
        <Skeleton className="h-7 w-2/3" />
        <Skeleton className="h-12" />
        <Skeleton className="h-11" />
      </div>
    );
  }

  if (session.isError || config.isError) {
    const failed = session.isError ? session.error : config.error;

    return (
      <ErrorState
        failure={failed ? failureOf(failed) : { message: '', unreachable: false }}
        onRetry={() => {
          void session.refetch();
          void config.refetch();
        }}
      />
    );
  }

  const account = session.data.user;

  if (account !== null && account.needs_phone === false && (open !== null || account.phone)) {
    return (
      <div role="status" className="flex flex-col items-center gap-3 rounded-lg bg-card p-6 text-center">
        <CircleCheck aria-hidden="true" className="size-10 text-success" />
        <h2 className="text-lg font-bold">{t('phone.doneTitle')}</h2>
        {account.phone ? (
          <p dir="ltr" className="font-semibold">
            {formatPhone(account.phone)}
          </p>
        ) : null}
        <p className="text-muted">{t('phone.doneBody')}</p>
        <LinkButton href={onward} className="w-full">
          {t('phone.continue')}
        </LinkButton>
      </div>
    );
  }

  if (open === null) {
    return <Start method={config.data.phone_confirmation ?? 'code'} onOpen={setOpen} onward={onward} />;
  }

  return 'link' in open ? (
    <WhatsappWait open={open} onRestart={() => setOpen(null)} />
  ) : (
    <CodeEntry open={open} onRestart={() => setOpen(null)} />
  );
}

function Start({
  method,
  onOpen,
  onward,
}: {
  method: string;
  onOpen: (open: Open) => void;
  onward: string;
}): ReactNode {
  const { t } = useI18n();
  const start = useStartPhoneConfirmation();
  const message = useFieldMessage();
  const form = useForm<{ phone: string }, unknown, PhoneValues>({
    resolver: zodResolver(phoneSchema),
    defaultValues: { phone: '' },
  });
  const whatsapp = method === 'whatsapp';

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit(({ phone }) =>
        start.mutate({ phone }, { onSuccess: (answer) => onOpen({ ...answer, phone }) }),
      )}
      className="flex flex-col gap-4"
    >
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-bold">{t('phone.startTitle')}</h2>
        <p className="text-muted">{t(whatsapp ? 'phone.startBodyWhatsapp' : 'phone.startBodyCode')}</p>
      </div>
      <TextField
        label={t('phone.label')}
        type="tel"
        inputMode="tel"
        dir="ltr"
        autoComplete="tel-national"
        placeholder={t('phone.placeholder')}
        inputClassName="text-end text-lg tracking-wide"
        error={message(form.formState.errors.phone)}
        {...form.register('phone')}
      />
      {start.isError ? <ErrorNote>{start.error.message || t('state.errorFallback')}</ErrorNote> : null}
      <Button type="submit" disabled={start.isPending}>
        {t(whatsapp ? 'phone.continueWhatsapp' : 'phone.send')}
      </Button>
      <LinkButton href={onward} look="quiet">
        {t('phone.later')}
      </LinkButton>
    </form>
  );
}

function expiryOf(open: Open): number {
  return (open.expires_at ? parseInstant(open.expires_at)?.getTime() : undefined) ?? Number.POSITIVE_INFINITY;
}

function useExpired(open: Open): boolean {
  const expiresAt = expiryOf(open);
  const [expired, setExpired] = useState(() => Date.now() >= expiresAt);

  useEffect(() => {
    if (!Number.isFinite(expiresAt)) {
      return undefined;
    }

    const timer = setTimeout(() => setExpired(true), Math.max(0, expiresAt - Date.now()));

    return () => clearTimeout(timer);
  }, [expiresAt]);

  return expired;
}

function WhatsappWait({ open, onRestart }: { open: Open & { link?: string }; onRestart: () => void }): ReactNode {
  const { t } = useI18n();
  const session = useSession();
  const expired = useExpired(open);
  const { refetch } = session;

  // The API confirms the number when the message arrives; `GET me` then says `needs_phone: false`.
  useEffect(() => {
    if (expired) {
      return undefined;
    }

    const timer = setInterval(() => {
      // No point asking while the resident is in WhatsApp and this tab is hidden: it asks on return.
      if (document.visibilityState === 'visible') {
        void refetch();
      }
    }, pollEvery);

    return () => clearInterval(timer);
  }, [expired, refetch]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-bold">{t('phone.whatsappTitle')}</h2>
        <p className="text-muted">{t('phone.whatsappBody')}</p>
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

function CodeEntry({ open, onRestart }: { open: Open & { length?: number }; onRestart: () => void }): ReactNode {
  const { t } = useI18n();
  const confirm = useConfirmPhoneCode();
  const message = useFieldMessage();
  const length = open.length ?? 6;
  const schema = useMemo(() => codeSchema(length), [length]);
  const form = useForm<{ code: string }, unknown, CodeValues>({
    resolver: zodResolver(schema),
    defaultValues: { code: '' },
  });
  const expired = useExpired(open) || confirm.error?.code === 'verification_code_expired';

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit(({ code }) => confirm.mutate({ code }))}
      className="flex flex-col gap-4"
    >
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-bold">{t('phone.codeTitle')}</h2>
        <p className="text-muted">
          {t('phone.codeBody', { length })} <span dir="ltr">{formatPhone(open.phone)}</span>
        </p>
      </div>
      <TextField
        label={t('phone.codeLabel')}
        hideLabel
        inputMode="numeric"
        dir="ltr"
        autoComplete="one-time-code"
        maxLength={length + 2}
        inputClassName="text-center text-2xl tracking-[0.4em]"
        error={message(form.formState.errors.code)}
        {...form.register('code')}
      />
      {confirm.isError ? <CodeProblem error={confirm.error} /> : null}
      {expired ? null : (
        <Button type="submit" disabled={confirm.isPending}>
          {t('phone.confirm')}
        </Button>
      )}
      <Button look={expired ? 'primary' : 'quiet'} onClick={onRestart}>
        {t(expired ? 'phone.newCode' : 'phone.changeNumber')}
      </Button>
    </form>
  );
}

/** The API's message, with the tries left when it counted them. */
function CodeProblem({ error }: { error: ApiError }): ReactNode {
  const { t } = useI18n();
  const left = error.numberDetail('attempts_left');

  return (
    <ErrorNote>
      {error.message || t('state.errorFallback')}
      {left === undefined ? null : ` ${t('phone.attemptsLeft', { count: left })}`}
    </ErrorNote>
  );
}
