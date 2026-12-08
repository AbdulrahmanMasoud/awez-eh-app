'use client';

import { type FavoriteType, isApiError } from '@awez/api';
import { useI18n } from '@awez/i18n/react';
import {
  type ReportReason,
  type ReportValues,
  type ViewingValues,
  cairoSlotToInstant,
  formatDate,
  formatTime,
  reportReasons,
  reportSchema,
  viewingDays,
  viewingHours,
  viewingSchema,
} from '@awez/logic';
import * as Dialog from '@radix-ui/react-dialog';
import { useRouter } from 'next/navigation';
import { type ReactNode, useId, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { StatusNote } from '@/components/ui/notice';
import { blockAccount, requestViewing, sendReport } from '@/lib/browse/actions';
import { goToSignIn } from '@/lib/browse/sign-in';
import { setApiErrors, zodResolver } from '@/lib/form';
import { useFieldMessage } from '@/lib/use-field-message';

import { Refusal } from './refusal';

/*
 * The sheets of an item's page: report, block, request a viewing. Loaded when one is opened
 * (`item-actions`), with the form library and the typed client they bring.
 */

function Sheet({
  title,
  body,
  onClose,
  children,
}: {
  title: string;
  body: string;
  onClose: () => void;
  children: ReactNode;
}): ReactNode {
  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-30 bg-ink/50" />
        <Dialog.Content className="fixed inset-x-0 bottom-0 z-40 mx-auto flex max-h-[90dvh] w-full max-w-xl flex-col gap-3 overflow-y-auto rounded-t-hero bg-card p-6 pb-[max(--spacing(6),env(safe-area-inset-bottom))]">
          <Dialog.Title className="text-lg font-bold">{title}</Dialog.Title>
          <Dialog.Description className="text-muted">{body}</Dialog.Description>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** A failed call: a dropped session goes to sign-in, anything else is kept to show. */
function caught(error: unknown, keep: (error: unknown) => void): void {
  if (isApiError(error) && error.isUnauthenticated) {
    goToSignIn();
  } else {
    keep(error);
  }
}

const field = 'min-h-12 w-full rounded-md border border-line bg-card px-3.5 text-md';

export function ReportDialog({
  type,
  id,
  onClose,
}: {
  type: FavoriteType;
  id: string;
  onClose: () => void;
}): ReactNode {
  const { locale, t } = useI18n();
  const message = useFieldMessage();
  const ids = useId();
  const [failure, setFailure] = useState<unknown>(null);
  const [sent, setSent] = useState(false);
  const form = useForm({
    resolver: zodResolver(reportSchema),
    // Nothing is chosen yet: the empty value is what the schema refuses with "choose a reason".
    defaultValues: { reason: '' as ReportReason, note: '' },
  });
  const { errors, isSubmitting } = form.formState;

  async function submit(values: ReportValues): Promise<void> {
    setFailure(null);

    try {
      await sendReport(locale, { type, id, reason: values.reason, note: values.note === '' ? null : values.note });
      setSent(true);
    } catch (error) {
      if (!(isApiError(error) && setApiErrors(error, form.setError, ['reason', 'note']))) {
        caught(error, setFailure);
      }
    }
  }

  if (sent) {
    return (
      <Sheet title={t('actions.reportTitle')} body={t('actions.reportBody')} onClose={onClose}>
        <StatusNote>{t('actions.reportSent')}</StatusNote>
        <Button onClick={onClose}>{t('state.close')}</Button>
      </Sheet>
    );
  }

  return (
    <Sheet title={t('actions.reportTitle')} body={t('actions.reportBody')} onClose={onClose}>
      <form noValidate onSubmit={(event) => void form.handleSubmit(submit)(event)} className="flex flex-col gap-3">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${ids}-reason`} className="text-sm font-medium">
            {t('actions.reportReason')}
          </label>
          <select
            id={`${ids}-reason`}
            aria-invalid={errors.reason ? true : undefined}
            className={field}
            {...form.register('reason')}
          >
            <option value="">{t('realEstate.viewingChoose')}</option>
            {reportReasons.map((reason) => (
              <option key={reason} value={reason}>
                {t(`actions.reasons.${reason}`)}
              </option>
            ))}
          </select>
          {errors.reason ? (
            <p role="alert" className="text-sm text-danger">
              {message(errors.reason)}
            </p>
          ) : null}
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${ids}-note`} className="text-sm font-medium">
            {t('actions.reportNote')}
          </label>
          <textarea id={`${ids}-note`} rows={3} className={`${field} py-2.5`} {...form.register('note')} />
          {errors.note ? (
            <p role="alert" className="text-sm text-danger">
              {message(errors.note)}
            </p>
          ) : null}
        </div>
        {failure !== null && <Refusal error={failure} />}
        <div className="mt-1 grid grid-cols-2 gap-3">
          <Button look="outline" onClick={onClose}>
            {t('account.cancel')}
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {t('actions.reportSend')}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}

export function BlockDialog({
  account,
  backHref,
  onClose,
}: {
  account: { id: string; name: string };
  backHref: string;
  onClose: () => void;
}): ReactNode {
  const { locale, t } = useI18n();
  const router = useRouter();
  const [failure, setFailure] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  async function block(): Promise<void> {
    setBusy(true);
    setFailure(null);

    try {
      await blockAccount(locale, account.id);
      // The API hides the blocked account's listings from now on: this page is one of them.
      router.replace(backHref);
      router.refresh();
    } catch (error) {
      caught(error, setFailure);
      setBusy(false);
    }
  }

  return (
    <Sheet title={t('actions.blockTitle', { name: account.name })} body={t('actions.blockBody')} onClose={onClose}>
      {failure !== null && <Refusal error={failure} />}
      <div className="mt-1 grid grid-cols-2 gap-3">
        <Button look="outline" onClick={onClose}>
          {t('account.cancel')}
        </Button>
        <Button look="danger" disabled={busy} onClick={() => void block()}>
          {t('actions.blockConfirm')}
        </Button>
      </div>
    </Sheet>
  );
}

export function ViewingDialog({ propertyId, onClose }: { propertyId: string; onClose: () => void }): ReactNode {
  const { locale, t } = useI18n();
  const language = locale === 'en' ? 'en' : 'ar';
  const message = useFieldMessage();
  const ids = useId();
  const [failure, setFailure] = useState<unknown>(null);
  const [sent, setSent] = useState(false);
  const days = useMemo(() => viewingDays(new Date()), []);
  const form = useForm({ resolver: zodResolver(viewingSchema), defaultValues: { day: '', hour: '', note: '' } });
  const { errors, isSubmitting } = form.formState;

  async function submit(values: ViewingValues): Promise<void> {
    const scheduledAt = cairoSlotToInstant(values.day, Number(values.hour));

    if (scheduledAt === null) {
      form.setError('hour', { message: 'form.hourRequired' });

      return;
    }

    setFailure(null);

    try {
      await requestViewing(locale, propertyId, {
        scheduled_at: scheduledAt,
        note: values.note === '' ? null : values.note,
      });
      setSent(true);
    } catch (error) {
      // The API names the time `scheduled_at`: its message belongs under the hour.
      const placed =
        isApiError(error) &&
        (setApiErrors(error, form.setError, ['note']) || error.fieldError('scheduled_at') !== undefined);

      if (isApiError(error) && error.fieldError('scheduled_at') !== undefined) {
        form.setError('hour', { type: 'api', message: error.fieldError('scheduled_at') ?? '' });
      }

      if (!placed) {
        caught(error, setFailure);
      }
    }
  }

  if (sent) {
    return (
      <Sheet title={t('realEstate.viewingSent')} body={t('realEstate.viewingSentBody')} onClose={onClose}>
        <Button onClick={onClose}>{t('state.close')}</Button>
      </Sheet>
    );
  }

  return (
    <Sheet title={t('realEstate.viewingTitle')} body={t('realEstate.viewingBody')} onClose={onClose}>
      <form noValidate onSubmit={(event) => void form.handleSubmit(submit)(event)} className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${ids}-day`} className="text-sm font-medium">
              {t('realEstate.viewingDay')}
            </label>
            <select
              id={`${ids}-day`}
              aria-invalid={errors.day ? true : undefined}
              className={field}
              {...form.register('day')}
            >
              <option value="">{t('realEstate.viewingChoose')}</option>
              {days.map((day) => (
                <option key={day} value={day}>
                  {formatDate(`${day}T10:00:00Z`, language)}
                </option>
              ))}
            </select>
            {errors.day ? (
              <p role="alert" className="text-sm text-danger">
                {message(errors.day)}
              </p>
            ) : null}
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${ids}-hour`} className="text-sm font-medium">
              {t('realEstate.viewingHour')}
            </label>
            <select
              id={`${ids}-hour`}
              aria-invalid={errors.hour ? true : undefined}
              className={field}
              {...form.register('hour')}
            >
              <option value="">{t('realEstate.viewingChoose')}</option>
              {viewingHours.map((hour) => (
                <option key={hour} value={hour}>
                  {formatTime(cairoSlotToInstant(days[0] ?? '', hour) ?? '', language)}
                </option>
              ))}
            </select>
            {errors.hour ? (
              <p role="alert" className="text-sm text-danger">
                {message(errors.hour)}
              </p>
            ) : null}
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${ids}-note`} className="text-sm font-medium">
            {t('realEstate.viewingNote')}
          </label>
          <textarea id={`${ids}-note`} rows={2} className={`${field} py-2.5`} {...form.register('note')} />
          {errors.note ? (
            <p role="alert" className="text-sm text-danger">
              {message(errors.note)}
            </p>
          ) : null}
        </div>
        {failure !== null && <Refusal error={failure} />}
        <div className="mt-1 grid grid-cols-2 gap-3">
          <Button look="outline" onClick={onClose}>
            {t('account.cancel')}
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {t('realEstate.viewingSend')}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
