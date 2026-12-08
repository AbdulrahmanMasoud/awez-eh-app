'use client';

import type { ApiError, MyProvider, UrgentJob } from '@awez/api';
import { useAnswerUrgentJob, useMyProvider, useSetAvailability, useUrgentJobs, useUrgentStats } from '@awez/api/react';
import { useI18n } from '@awez/i18n/react';
import {
  type UrgentOfferBody,
  type UrgentOfferValues,
  formatDistance,
  formatMoney,
  formatNumber,
  formatTime,
  parseInstant,
  urgentOfferSchema,
} from '@awez/logic';
import { MapPin, Siren, Timer } from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';

import { localeOf } from '@/components/bookings/booking-card';
import { ErrorState, failureOf } from '@/components/error-state';
import { Section } from '@/components/publish/fields';
import { FormSkeleton, SendProblem } from '@/components/publish/kit';
import { Skeleton } from '@/components/skeleton';
import { Button, LinkButton } from '@/components/ui/button';
import { ErrorNote, StatusNote } from '@/components/ui/notice';
import { Picture } from '@/components/ui/picture';
import { TextField } from '@/components/ui/text-field';
import { spreadApiErrors, zodResolver } from '@/lib/form';
import { announce } from '@/lib/toast';
import { useFieldMessage } from '@/lib/use-field-message';
import { useOnline } from '@/lib/use-online';

/** `/me/provider/urgent`: availability for urgent jobs, the record so far, and the jobs asked now. */
export function ProviderUrgentScreen(): ReactNode {
  const { t } = useI18n();
  const provider = useMyProvider();
  const online = useOnline();

  if (provider.isPending) {
    return <FormSkeleton />;
  }

  if (provider.isError) {
    return <ErrorState failure={failureOf(provider.error)} onRetry={() => void provider.refetch()} />;
  }

  // Craftsman mode is for a published profile; the API refuses the rest too.
  if (provider.data?.status !== 'published') {
    return (
      <section className="flex flex-col items-center gap-3 rounded-xl bg-card p-6 text-center">
        <Siren aria-hidden="true" className="size-10 text-green" />
        <p className="text-muted">{t('providerMode.notProvider')}</p>
        <LinkButton href="/me/provider">{t('providerMode.makeProfile')}</LinkButton>
      </section>
    );
  }

  const available = provider.data.availability?.available === true;

  return (
    <div className="flex flex-col gap-4">
      {online ? null : <StatusNote>{t('state.offlineBanner')}</StatusNote>}
      <Availability provider={provider.data} />
      <Stats />
      <Jobs live={available} />
    </div>
  );
}

type Finding = { state: 'idle' } | { state: 'finding' } | { state: 'denied' };

function Availability({ provider }: { provider: MyProvider }): ReactNode {
  const { t, locale } = useI18n();
  const lang = localeOf(locale);
  const set = useSetAvailability();
  const [finding, setFinding] = useState<Finding>({ state: 'idle' });
  const availability = provider.availability;
  const on = availability?.available === true;

  function turnOn(): void {
    setFinding({ state: 'finding' });
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setFinding({ state: 'idle' });
        set.mutate({ available: true, lat: coords.latitude, lng: coords.longitude });
      },
      () => setFinding({ state: 'denied' }),
      { enableHighAccuracy: true, timeout: 15_000 },
    );
  }

  return (
    <section
      className={`flex flex-col gap-3 rounded-xl p-4 ${on ? 'bg-green text-white' : 'border border-line bg-card'}`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-col">
          <h2 className="text-lg font-bold">{t(on ? 'providerMode.on' : 'providerMode.off')}</h2>
          <p className={on ? 'text-sm' : 'text-sm text-muted'}>
            {on && availability?.until
              ? t('providerMode.onBody', { time: formatTime(availability.until, lang) })
              : on
                ? null
                : t('providerMode.offBody')}
          </p>
        </div>
        <label className="flex min-h-11 cursor-pointer items-center gap-2 font-semibold">
          <input
            type="checkbox"
            role="switch"
            className="size-6 accent-yellow"
            checked={on}
            disabled={set.isPending || finding.state === 'finding'}
            onChange={() => (on ? set.mutate({ available: false }) : turnOn())}
          />
          {t('providerMode.toggle')}
        </label>
      </div>
      {finding.state === 'finding' ? <p role="status">{t('providerMode.locating')}</p> : null}
      {finding.state === 'denied' ? <ErrorNote>{t('providerMode.locationDenied')}</ErrorNote> : null}
      {set.isError ? <ErrorNote>{set.error.message || t('state.errorFallback')}</ErrorNote> : null}
    </section>
  );
}

function Stats(): ReactNode {
  const { t, locale } = useI18n();
  const lang = localeOf(locale);
  const stats = useUrgentStats();

  if (stats.isPending) {
    return <Skeleton className="h-28" />;
  }

  if (stats.isError) {
    return <ErrorNote>{stats.error.message || t('state.errorFallback')}</ErrorNote>;
  }

  const data = stats.data ?? {};
  const cells = [
    ['providerMode.received', data.received],
    ['providerMode.answered', data.answered],
    ['providerMode.offered', data.offered],
    ['providerMode.accepted', data.accepted],
  ] as const;

  return (
    <Section title={t('providerMode.stats')}>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {cells.map(([label, value]) => (
          <div key={label} className="flex flex-col items-center gap-1 rounded-lg bg-background p-3">
            <dt className="text-xs text-muted">{t(label)}</dt>
            <dd className="text-xl font-bold">{formatNumber(value ?? 0, lang)}</dd>
          </div>
        ))}
      </dl>
      {typeof data.average_answer_seconds === 'number' ? (
        <p className="text-sm text-muted">
          {t('providerMode.averageAnswer')}:{' '}
          <b className="text-ink">
            {t('providerMode.seconds', { count: formatNumber(data.average_answer_seconds, lang) })}
          </b>
        </p>
      ) : null}
    </Section>
  );
}

function Jobs({ live }: { live: boolean }): ReactNode {
  const { t } = useI18n();
  const jobs = useUrgentJobs(live);
  const now = useTicking(live);

  if (jobs.isPending) {
    return <Skeleton className="h-40" />;
  }

  if (jobs.isError && (jobs.data === undefined || jobs.error.isGone)) {
    return <ErrorState failure={failureOf(jobs.error)} onRetry={() => void jobs.refetch()} />;
  }

  const rows = jobs.data ?? [];

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-bold">{t('providerMode.jobs')}</h2>
      {rows.length === 0 ? (
        <p className="rounded-xl bg-card p-5 text-center text-muted">
          {t(live ? 'providerMode.jobsEmpty' : 'providerMode.jobsOff')}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((job) => (
            <li key={job.booking_id}>
              <JobCard job={job} now={now} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** The time now, once a second while jobs may be waiting for an answer. */
function useTicking(on: boolean): Date {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    if (!on) {
      return undefined;
    }

    const timer = setInterval(() => setNow(new Date()), 1000);

    return () => clearInterval(timer);
  }, [on]);

  return now;
}

const jobStates = ['waiting', 'offered', 'accepted', 'taken', 'declined', 'missed', 'closed'] as const;

type JobState = (typeof jobStates)[number];

function isJobState(state: string | undefined): state is JobState {
  return jobStates.some((known) => known === state);
}

function JobCard({ job, now }: { job: UrgentJob; now: Date }): ReactNode {
  const { t, locale } = useI18n();
  const lang = localeOf(locale);
  const allowed = job.allowed_actions ?? [];
  const until = job.answer_until ? parseInstant(job.answer_until) : null;
  const left = until === null ? null : Math.max(0, Math.round((until.getTime() - now.getTime()) / 1000));
  const price = job.price?.amount
    ? formatMoney({ amount: job.price.amount, currency: job.price.currency ?? 'EGP' }, lang)
    : null;

  return (
    <article className="flex flex-col gap-2.5 rounded-xl border border-line bg-card p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 rounded-full bg-orange px-2.5 py-1 text-xs font-semibold text-white">
          <Siren aria-hidden="true" className="size-3.5" />
          {job.trade?.name}
        </span>
        {isJobState(job.state) ? (
          <span className="rounded-full bg-green-light px-2.5 py-1 text-xs font-semibold text-green-dark">
            {t(`providerMode.states.${job.state}`)}
          </span>
        ) : null}
      </div>
      {job.note ? <p className="leading-relaxed whitespace-pre-line">{job.note}</p> : null}
      {job.photos && job.photos.length > 0 ? (
        <div className="flex gap-2 overflow-x-auto [scrollbar-width:none]">
          {job.photos.map((photo, index) =>
            photo.thumb_url ? (
              <a key={photo.id ?? index} href={photo.large_url ?? photo.thumb_url} className="shrink-0">
                <Picture
                  src={photo.thumb_url}
                  alt={t('requests.photoOf', { index: formatNumber(index + 1, lang) })}
                  width={120}
                  height={90}
                  className="h-22 w-30 rounded-lg object-cover"
                />
              </a>
            ) : null,
          )}
        </div>
      ) : null}
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
        {typeof job.distance_m === 'number' ? (
          <span className="inline-flex items-center gap-1">
            <MapPin aria-hidden="true" className="size-4" />
            {t('providerMode.distance', { distance: formatDistance(job.distance_m, lang) })}
          </span>
        ) : null}
        {left !== null && allowed.includes('offer') ? (
          <span className="inline-flex items-center gap-1 font-semibold text-orange">
            <Timer aria-hidden="true" className="size-4" />
            {t('providerMode.timeLeft', { seconds: formatNumber(left, lang) })}
          </span>
        ) : null}
      </p>
      {typeof job.eta_minutes === 'number' ? (
        <p className="text-sm font-semibold">
          {t('providerMode.yourOffer', { minutes: formatNumber(job.eta_minutes, lang) })}
          {price ? ` · ${price}` : null}
        </p>
      ) : null}
      {allowed.includes('offer') || allowed.includes('decline') ? (
        <OfferForm
          bookingId={job.booking_id ?? ''}
          canOffer={allowed.includes('offer')}
          canDecline={allowed.includes('decline')}
        />
      ) : null}
      {job.state === 'accepted' && job.booking_id ? (
        <LinkButton href={`/bookings/${job.booking_id}`}>{t('providerMode.openBooking')}</LinkButton>
      ) : null}
    </article>
  );
}

const offerFields = ['eta_minutes', 'price'] as const;

function OfferForm({
  bookingId,
  canOffer,
  canDecline,
}: {
  bookingId: string;
  canOffer: boolean;
  canDecline: boolean;
}): ReactNode {
  const { t } = useI18n();
  const message = useFieldMessage();
  const answer = useAnswerUrgentJob();
  const [leftover, setLeftover] = useState<string[]>([]);
  const form = useForm<UrgentOfferValues, unknown, UrgentOfferBody>({
    resolver: zodResolver(urgentOfferSchema),
    defaultValues: { eta_minutes: '', price: '' },
  });
  const errors = form.formState.errors;
  const failed = (error: ApiError): void => setLeftover(spreadApiErrors(error, form.setError, offerFields));

  const send = form.handleSubmit((offer) => {
    setLeftover([]);
    answer.mutate({ bookingId, offer }, { onSuccess: () => announce(t('providerMode.offerSent')), onError: failed });
  });

  return (
    <form noValidate onSubmit={send} className="flex flex-col gap-3">
      {canOffer ? (
        <div className="grid grid-cols-2 gap-3">
          <TextField
            label={t('providerMode.etaLabel')}
            inputMode="numeric"
            error={message(errors.eta_minutes)}
            {...form.register('eta_minutes')}
          />
          <TextField
            label={t('providerMode.priceLabel')}
            inputMode="decimal"
            error={message(errors.price)}
            {...form.register('price')}
          />
        </div>
      ) : null}
      <SendProblem error={answer.error} leftover={leftover} />
      <div className="grid grid-cols-2 gap-2">
        {canDecline ? (
          <Button
            look="outline"
            disabled={answer.isPending}
            onClick={() =>
              answer.mutate(
                { bookingId, offer: null },
                { onSuccess: () => announce(t('providerMode.declined')), onError: failed },
              )
            }
          >
            {t('providerMode.decline')}
          </Button>
        ) : null}
        {canOffer ? (
          <Button type="submit" disabled={answer.isPending}>
            {t('providerMode.offer')}
          </Button>
        ) : null}
      </div>
    </form>
  );
}
