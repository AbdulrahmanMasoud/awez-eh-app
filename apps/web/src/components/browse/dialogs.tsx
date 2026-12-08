'use client';

import { type FavoriteType, isApiError } from '@awez/api';
import { useI18n } from '@awez/i18n/react';
import {
  type ReportReason,
  type ReportValues,
  type ViewingValues,
  type VisitFormBody,
  type VisitFormValues,
  cairoSlotToInstant,
  reportReasons,
  reportSchema,
  viewingDays,
  viewingSchema,
  visitSchema,
} from '@awez/logic';
import { LocateFixed } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { type ReactNode, useId, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';

import { SlotFields } from '@/components/bookings/slot-fields';
import { Button, buttonClass } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { StatusNote } from '@/components/ui/notice';
import { blockAccount, bookVisit, requestViewing, sendReport } from '@/lib/browse/actions';
import { goToSignIn } from '@/lib/browse/sign-in';
import { setApiErrors, zodResolver } from '@/lib/form';
import { useFieldMessage } from '@/lib/use-field-message';

import { Refusal } from './refusal';

/*
 * The sheets of an item's page: report, block, request a viewing. Loaded when one is opened
 * (`item-actions`), with the form library and the typed client they bring.
 */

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

/** Sent: where to follow the booking, or close. */
function BookingSent({ id, onClose }: { id: string | undefined; onClose: () => void }): ReactNode {
  const { t } = useI18n();

  return (
    <div className="grid grid-cols-2 gap-3">
      <Button look="outline" onClick={onClose}>
        {t('state.close')}
      </Button>
      {id ? (
        <a href={`/bookings/${id}`} className={buttonClass('primary')}>
          {t('bookings.follow')}
        </a>
      ) : null}
    </div>
  );
}

export function ViewingDialog({ propertyId, onClose }: { propertyId: string; onClose: () => void }): ReactNode {
  const { locale, t } = useI18n();
  const message = useFieldMessage();
  const ids = useId();
  const [failure, setFailure] = useState<unknown>(null);
  const [sent, setSent] = useState<{ id?: string } | null>(null);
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
      setSent(
        await requestViewing(locale, propertyId, {
          scheduled_at: scheduledAt,
          note: values.note === '' ? null : values.note,
        }),
      );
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

  if (sent !== null) {
    return (
      <Sheet title={t('realEstate.viewingSent')} body={t('realEstate.viewingSentBody')} onClose={onClose}>
        <BookingSent id={sent.id} onClose={onClose} />
      </Sheet>
    );
  }

  return (
    <Sheet title={t('realEstate.viewingTitle')} body={t('realEstate.viewingBody')} onClose={onClose}>
      <form noValidate onSubmit={(event) => void form.handleSubmit(submit)(event)} className="flex flex-col gap-3">
        <SlotFields
          days={days}
          day={form.register('day')}
          hour={form.register('hour')}
          dayError={errors.day}
          hourError={errors.hour}
        />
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

type Located =
  { state: 'none' } | { state: 'finding' } | { state: 'set'; lat: number; lng: number } | { state: 'denied' };

/** "Book a time" with a craftsman: a day and hour, what for, and where to come. */
export function VisitDialog({ providerId, onClose }: { providerId: string; onClose: () => void }): ReactNode {
  const { locale, t } = useI18n();
  const message = useFieldMessage();
  const ids = useId();
  const [failure, setFailure] = useState<unknown>(null);
  const [sent, setSent] = useState<{ id?: string } | null>(null);
  const [place, setPlace] = useState<Located>({ state: 'none' });
  const days = useMemo(() => viewingDays(new Date()), []);
  const form = useForm<VisitFormValues, unknown, VisitFormBody>({
    resolver: zodResolver(visitSchema),
    defaultValues: { day: '', hour: '', note: '', address_note: '', location: null },
  });
  const { errors, isSubmitting } = form.formState;

  function locate(): void {
    setPlace({ state: 'finding' });
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const pin = { lat: coords.latitude, lng: coords.longitude };

        setPlace({ state: 'set', ...pin });
        form.setValue('location', pin);
        form.clearErrors('address_note');
      },
      () => setPlace({ state: 'denied' }),
      { enableHighAccuracy: true, timeout: 15_000 },
    );
  }

  async function submit(body: VisitFormBody): Promise<void> {
    setFailure(null);

    try {
      setSent(await bookVisit(locale, providerId, body));
    } catch (error) {
      const placed = isApiError(error) && setApiErrors(error, form.setError, ['note', 'address_note']);

      if (isApiError(error) && error.fieldError('scheduled_at') !== undefined) {
        form.setError('hour', { type: 'api', message: error.fieldError('scheduled_at') ?? '' });
      }

      if (!placed && !(isApiError(error) && error.fieldError('scheduled_at') !== undefined)) {
        caught(error, setFailure);
      }
    }
  }

  if (sent !== null) {
    return (
      <Sheet title={t('bookings.bookSent')} body={t('bookings.bookSentBody')} onClose={onClose}>
        <BookingSent id={sent.id} onClose={onClose} />
      </Sheet>
    );
  }

  return (
    <Sheet title={t('bookings.bookTitle')} body={t('bookings.bookBody')} onClose={onClose}>
      <form noValidate onSubmit={(event) => void form.handleSubmit(submit)(event)} className="flex flex-col gap-3">
        <SlotFields
          days={days}
          day={form.register('day')}
          hour={form.register('hour')}
          dayError={errors.day}
          hourError={errors.hour}
        />
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${ids}-note`} className="text-sm font-medium">
            {t('bookings.bookNote')}
          </label>
          <textarea id={`${ids}-note`} rows={2} className={`${field} py-2.5`} {...form.register('note')} />
          {errors.note ? (
            <p role="alert" className="text-sm text-danger">
              {message(errors.note)}
            </p>
          ) : null}
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${ids}-address`} className="text-sm font-medium">
            {t('bookings.addressNote')}
          </label>
          <input
            id={`${ids}-address`}
            aria-invalid={errors.address_note ? true : undefined}
            className={field}
            {...form.register('address_note')}
          />
          {errors.address_note ? (
            <p role="alert" className="text-sm text-danger">
              {message(errors.address_note)}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button look="outline" disabled={place.state === 'finding'} onClick={locate}>
            <LocateFixed aria-hidden="true" className="size-4.5" />
            {t('bookings.useLocation')}
          </Button>
          <p role="status" className="text-sm text-muted">
            {place.state === 'finding'
              ? t('bookings.locating')
              : place.state === 'set'
                ? t('bookings.locationSet')
                : place.state === 'denied'
                  ? t('bookings.locationDenied')
                  : null}
          </p>
        </div>
        {failure !== null && <Refusal error={failure} />}
        <div className="mt-1 grid grid-cols-2 gap-3">
          <Button look="outline" onClick={onClose}>
            {t('account.cancel')}
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {t('bookings.confirmBooking')}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
