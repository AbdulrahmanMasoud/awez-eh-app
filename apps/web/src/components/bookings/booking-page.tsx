'use client';

import type { ApiError, BookingStep } from '@awez/api';
import { useBooking, useMoveBooking, useRescheduleBooking, useReviewBooking } from '@awez/api/react';
import { useI18n } from '@awez/i18n/react';
import {
  type RescheduleFormBody,
  type RescheduleFormValues,
  type ReviewFormBody,
  type ReviewFormValues,
  formatDateTime,
  formatMoney,
  formatNumber,
  rescheduleSchema,
  reviewSchema,
  viewingDays,
} from '@awez/logic';
import * as Dialog from '@radix-ui/react-dialog';
import { CalendarClock, MapPin, Star } from 'lucide-react';
import Link from 'next/link';
import { type ReactNode, useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import { Person } from '@/components/browse/detail';
import { ErrorState, failureOf } from '@/components/error-state';
import { TextArea } from '@/components/publish/fields';
import { FormSkeleton, SendProblem } from '@/components/publish/kit';
import { Button, LinkButton } from '@/components/ui/button';
import { ErrorNote, StatusNote } from '@/components/ui/notice';
import { Sheet } from '@/components/ui/sheet';
import { PushPrompt } from '@/components/push/push-prompt';
import { spreadApiErrors, zodResolver } from '@/lib/form';
import { announce } from '@/lib/toast';
import { useFieldMessage } from '@/lib/use-field-message';
import { useOnline } from '@/lib/use-online';

import { type BookingLike, BookingStatus, isKnownStatus, localeOf } from './booking-card';
import { SlotFields } from './slot-fields';

/** `/bookings/[id]`: where the booking stands, its steps, and what the API lets the account do. */
export function BookingScreen({ id }: { id: string }): ReactNode {
  const { t } = useI18n();
  const booking = useBooking(id);

  if (booking.isPending) {
    return <FormSkeleton />;
  }

  if (booking.isError && (booking.data === undefined || booking.error.isGone)) {
    if (booking.error.isNotFound || booking.error.isForbidden) {
      return (
        <section className="flex flex-col items-center gap-3 rounded-xl bg-card p-6 text-center">
          <p className="text-muted">{t('bookings.notFound')}</p>
          <LinkButton href="/bookings">{t('bookings.title')}</LinkButton>
        </section>
      );
    }

    return <ErrorState failure={failureOf(booking.error)} onRetry={() => void booking.refetch()} />;
  }

  return <BookingDetails booking={booking.data ?? {}} />;
}

function subjectHref(booking: BookingLike): string | null {
  const subject = booking.subject;

  if (!subject?.id) {
    return null;
  }

  return subject.type === 'property' ? `/real-estate/${subject.id}` : `/services/${subject.id}`;
}

function BookingDetails({ booking }: { booking: BookingLike }): ReactNode {
  const { t, locale } = useI18n();
  const lang = localeOf(locale);
  const online = useOnline();
  const status = isKnownStatus(booking.status) ? booking.status : null;
  const href = subjectHref(booking);
  const price = booking.estimated_price?.amount
    ? formatMoney({ amount: booking.estimated_price.amount, currency: booking.estimated_price.currency ?? 'EGP' }, lang)
    : null;
  const resident = booking.role === 'resident';
  const other = resident ? booking.counterpart : booking.resident;

  return (
    <div className="flex flex-col gap-4">
      {online ? null : <StatusNote>{t('state.offlineBanner')}</StatusNote>}
      <section className="flex flex-col gap-2 rounded-xl bg-green-light p-4">
        <span className="flex flex-wrap items-center gap-2">
          <BookingStatus status={booking.status} />
          {booking.kind === 'property_viewing' || booking.kind === 'service_visit' ? (
            <span className="text-sm text-green-dark">{t(`bookings.kinds.${booking.kind}`)}</span>
          ) : null}
        </span>
        {status ? <p className="font-semibold text-green-dark">{t(`bookings.hero.${status}`)}</p> : null}
      </section>
      {booking.status === 'requested' || booking.status === 'confirmed' ? <PushPrompt /> : null}

      <dl className="flex flex-col gap-3 rounded-xl border border-line bg-card p-4 text-sm">
        <Fact
          label={t('bookings.what')}
          value={
            href ? (
              <Link href={href} className="text-green-dark underline underline-offset-4">
                {booking.subject?.title}
              </Link>
            ) : (
              booking.subject?.title
            )
          }
        />
        {booking.scheduled_at ? (
          <Fact
            label={t('bookings.when')}
            value={
              <span className="inline-flex items-center gap-1.5">
                <CalendarClock aria-hidden="true" className="size-4" />
                {formatDateTime(booking.scheduled_at, lang)}
              </span>
            }
          />
        ) : null}
        {price ? <Fact label={t('bookings.price')} value={price} /> : null}
        {booking.note ? <Fact label={t('bookings.note')} value={booking.note} stacked /> : null}
        {booking.address?.note || booking.address?.location ? (
          <Fact
            label={t('bookings.address')}
            stacked
            value={
              <span className="flex flex-col gap-1">
                {booking.address.note ? <span>{booking.address.note}</span> : null}
                {booking.address.location ? (
                  <span className="inline-flex items-center gap-1 text-muted">
                    <MapPin aria-hidden="true" className="size-4 text-green" />
                    {t('bookings.pinShared')}
                  </span>
                ) : null}
              </span>
            }
          />
        ) : null}
        {booking.address_hidden ? <p className="text-muted">{t('bookings.addressHidden')}</p> : null}
      </dl>

      {other ? (
        <Person
          title={t(resident ? 'bookings.counterpart' : 'bookings.resident')}
          name={other.name}
          avatarUrl={other.avatar_url}
          memberSince={other.member_since}
          confirmed={other.has_confirmed_phone}
          locale={lang}
        />
      ) : null}

      <ReviewPart booking={booking} />
      <Moves booking={booking} />
      <Timeline steps={booking.timeline ?? []} />
    </div>
  );
}

function Fact({ label, value, stacked = false }: { label: string; value: ReactNode; stacked?: boolean }): ReactNode {
  return (
    <div className={stacked ? 'flex flex-col gap-1' : 'flex items-center justify-between gap-3'}>
      <dt className="text-muted">{label}</dt>
      <dd className="font-semibold">{value}</dd>
    </div>
  );
}

/** The order the moves are offered in; the API decides which of them show. */
const forward = ['confirm', 'on-the-way', 'start', 'complete'] as const;
const asking = ['decline', 'cancel', 'no-show'] as const;

type AskingMove = (typeof asking)[number];

function Moves({ booking }: { booking: BookingLike }): ReactNode {
  const { t } = useI18n();
  const id = booking.id ?? '';
  const allowed = booking.allowed_actions ?? [];
  const move = useMoveBooking(id);
  const [ask, setAsk] = useState<AskingMove | null>(null);
  const [moving, setMoving] = useState(false);
  const shown = [...forward, ...asking].filter((name) => allowed.includes(name));
  const canMove = allowed.includes('reschedule');

  if (shown.length === 0 && !canMove) {
    return null;
  }

  return (
    <section className="flex flex-col gap-2">
      {move.isError ? <ErrorNote>{move.error.message || t('state.errorFallback')}</ErrorNote> : null}
      {forward
        .filter((name) => allowed.includes(name))
        .map((name) => (
          <Button
            key={name}
            disabled={move.isPending}
            onClick={() => move.mutate({ move: name }, { onSuccess: () => announce(t('bookings.moved')) })}
          >
            {t(`bookings.moves.${name}`)}
          </Button>
        ))}
      {canMove ? (
        <Button look="outline" onClick={() => setMoving(true)}>
          {t('bookings.moves.reschedule')}
        </Button>
      ) : null}
      {asking
        .filter((name) => allowed.includes(name))
        .map((name) => (
          <Button key={name} look="outline" disabled={move.isPending} onClick={() => setAsk(name)}>
            {t(`bookings.moves.${name}`)}
          </Button>
        ))}
      {ask ? (
        <AskMove
          name={ask}
          busy={move.isPending}
          onClose={() => setAsk(null)}
          onYes={(note) => {
            move.mutate(
              { move: ask, body: note === '' ? {} : { note } },
              { onSuccess: () => announce(t(ask === 'cancel' ? 'bookings.cancelled' : 'bookings.moved')) },
            );
            setAsk(null);
          }}
        />
      ) : null}
      {moving ? <RescheduleSheet id={id} onClose={() => setMoving(false)} /> : null}
    </section>
  );
}

/** "Are you sure?" for a move that ends the booking, with an optional reason for the other side. */
function AskMove({
  name,
  busy,
  onClose,
  onYes,
}: {
  name: AskingMove;
  busy: boolean;
  onClose: () => void;
  onYes: (note: string) => void;
}): ReactNode {
  const { t } = useI18n();
  const [note, setNote] = useState('');

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-ink/50" />
        <Dialog.Content className="fixed inset-x-4 top-1/2 z-50 mx-auto flex max-w-md -translate-y-1/2 flex-col gap-3 rounded-xl bg-card p-5">
          <Dialog.Title className="text-lg font-bold">{t(`bookings.ask.${name}.title`)}</Dialog.Title>
          <Dialog.Description className="text-muted">{t(`bookings.ask.${name}.body`)}</Dialog.Description>
          <TextArea
            label={t('bookings.reasonOptional')}
            rows={2}
            maxLength={500}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
          <div className="flex gap-2">
            <Button look="danger" className="flex-1" disabled={busy} onClick={() => onYes(note.trim())}>
              {t(`bookings.ask.${name}.yes`)}
            </Button>
            <Dialog.Close asChild>
              <Button look="outline" className="flex-1">
                {t('bookings.keep')}
              </Button>
            </Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

const rescheduleFields = ['scheduled_at', 'reason'] as const;

function RescheduleSheet({ id, onClose }: { id: string; onClose: () => void }): ReactNode {
  const { t } = useI18n();
  const message = useFieldMessage();
  const reschedule = useRescheduleBooking(id);
  const [leftover, setLeftover] = useState<string[]>([]);
  const days = useMemo(() => viewingDays(new Date()), []);
  const form = useForm<RescheduleFormValues, unknown, RescheduleFormBody>({
    resolver: zodResolver(rescheduleSchema),
    defaultValues: { day: '', hour: '', reason: '' },
  });
  const errors = form.formState.errors;

  const send = form.handleSubmit((body) => {
    setLeftover([]);
    reschedule.mutate(body, {
      onSuccess: () => {
        announce(t('bookings.rescheduled'));
        onClose();
      },
      // The API names the time `scheduled_at`: its message belongs under the hour.
      onError: (error: ApiError) =>
        setLeftover(spreadApiErrors(error, form.setError, rescheduleFields, { scheduled_at: 'hour' })),
    });
  });

  return (
    <Sheet title={t('bookings.rescheduleTitle')} body={t('bookings.rescheduleBody')} onClose={onClose}>
      <form noValidate onSubmit={send} className="flex flex-col gap-3">
        <SlotFields
          days={days}
          day={form.register('day')}
          hour={form.register('hour')}
          dayError={errors.day}
          hourError={errors.hour}
        />
        <TextArea
          label={t('bookings.reason')}
          rows={2}
          maxLength={500}
          error={message(errors.reason)}
          {...form.register('reason')}
        />
        <SendProblem error={reschedule.error} leftover={leftover} />
        <div className="grid grid-cols-2 gap-3">
          <Button look="outline" onClick={onClose}>
            {t('account.cancel')}
          </Button>
          <Button type="submit" disabled={reschedule.isPending}>
            {t('bookings.moves.reschedule')}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}

/** A completed visit: "rate it" while the API allows, the stars once rated. */
function ReviewPart({ booking }: { booking: BookingLike }): ReactNode {
  const { t, locale } = useI18n();
  const [open, setOpen] = useState(false);

  if (booking.review?.rating !== undefined) {
    return (
      <p className="flex items-center gap-2 rounded-xl bg-card p-3.5 text-sm font-semibold">
        <Star aria-hidden="true" className="size-4.5 fill-yellow text-yellow" />
        {t('bookings.yourRating', { rating: formatNumber(booking.review.rating, localeOf(locale)) })}
      </p>
    );
  }

  if (!booking.can_review) {
    return null;
  }

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Star aria-hidden="true" className="size-4.5" />
        {t('bookings.rate')}
      </Button>
      {open ? (
        <ReviewSheet id={booking.id ?? ''} name={booking.subject?.title ?? ''} onClose={() => setOpen(false)} />
      ) : null}
    </>
  );
}

const reviewFields = ['rating', 'comment'] as const;

function ReviewSheet({ id, name, onClose }: { id: string; name: string; onClose: () => void }): ReactNode {
  const { t, locale } = useI18n();
  const lang = localeOf(locale);
  const message = useFieldMessage();
  const review = useReviewBooking(id);
  const [leftover, setLeftover] = useState<string[]>([]);
  const form = useForm<ReviewFormValues, unknown, ReviewFormBody>({
    resolver: zodResolver(reviewSchema),
    defaultValues: { rating: 0, comment: '' },
  });
  const errors = form.formState.errors;
  const rating = useWatch({ control: form.control, name: 'rating' });

  const send = form.handleSubmit((body) => {
    setLeftover([]);
    review.mutate(body, {
      onSuccess: () => {
        announce(t('bookings.rated'));
        onClose();
      },
      onError: (error: ApiError) => setLeftover(spreadApiErrors(error, form.setError, reviewFields)),
    });
  });

  return (
    <Sheet title={t('bookings.rateTitle', { name })} body={t('bookings.rateBody')} onClose={onClose}>
      <form noValidate onSubmit={send} className="flex flex-col gap-3">
        <fieldset className="flex flex-col gap-1.5">
          <legend className="text-sm font-medium">{t('bookings.stars')}</legend>
          <div className="flex justify-center gap-1">
            {[1, 2, 3, 4, 5].map((value) => (
              <label
                key={value}
                className="flex size-11 cursor-pointer items-center justify-center rounded-full has-focus-visible:outline-2 has-focus-visible:outline-green"
              >
                <input
                  type="radio"
                  className="sr-only"
                  value={value}
                  checked={rating === value}
                  onChange={() => form.setValue('rating', value, { shouldValidate: form.formState.isSubmitted })}
                />
                <Star
                  aria-hidden="true"
                  className={`size-8 ${value <= rating ? 'fill-yellow text-yellow' : 'text-line'}`}
                />
                <span className="sr-only">{t('bookings.star', { count: formatNumber(value, lang) })}</span>
              </label>
            ))}
          </div>
          {errors.rating ? (
            <p role="alert" className="text-center text-sm text-danger">
              {message(errors.rating)}
            </p>
          ) : null}
        </fieldset>
        <TextArea
          label={t('bookings.comment')}
          rows={3}
          maxLength={1000}
          error={message(errors.comment)}
          {...form.register('comment')}
        />
        <SendProblem error={review.error} leftover={leftover} />
        <Button type="submit" disabled={review.isPending}>
          {t('bookings.sendRating')}
        </Button>
      </form>
    </Sheet>
  );
}

/** Every step of the booking, as the API wrote it down. */
function Timeline({ steps }: { steps: readonly BookingStep[] }): ReactNode {
  const { t, locale } = useI18n();
  const lang = localeOf(locale);

  if (steps.length === 0) {
    return null;
  }

  return (
    <section className="flex flex-col gap-3 rounded-xl bg-card p-4">
      <h2 className="font-bold">{t('bookings.timeline')}</h2>
      <ol className="flex flex-col gap-3 border-s-2 border-green-light ps-4">
        {steps.map((step, index) => (
          <li key={`${step.at ?? ''}-${index}`} className="flex flex-col gap-0.5 text-sm">
            <span className="font-semibold">{stepText(step, t, lang)}</span>
            <span className="text-xs text-muted">
              {[byText(step.by, t), step.at ? formatDateTime(step.at, lang) : null].filter(Boolean).join(' · ')}
            </span>
            {step.note ? <span className="text-muted">{t('bookings.stepReason', { note: step.note })}</span> : null}
          </li>
        ))}
      </ol>
    </section>
  );
}

type Translate = ReturnType<typeof useI18n>['t'];

function stepText(step: BookingStep, t: Translate, lang: ReturnType<typeof localeOf>): string {
  if (step.kind === 'rescheduled') {
    return t('bookings.stepMoved', {
      from: step.old_scheduled_at ? formatDateTime(step.old_scheduled_at, lang) : '',
      to: step.new_scheduled_at ? formatDateTime(step.new_scheduled_at, lang) : '',
    });
  }

  if (step.from_status === null || step.from_status === undefined) {
    return t('bookings.stepCreated');
  }

  return isKnownStatus(step.to_status) ? t(`bookings.status.${step.to_status}`) : (step.to_status ?? '');
}

function byText(by: string | undefined, t: Translate): string | null {
  return by === 'resident' || by === 'counterpart' || by === 'platform' || by === 'system'
    ? t(`bookings.by.${by}`)
    : null;
}
