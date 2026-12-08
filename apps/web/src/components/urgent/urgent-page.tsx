'use client';

import type { UrgentOffer, UrgentRequest } from '@awez/api';
import { useAcceptUrgentOffer, useMoveBooking, useUrgentRequest } from '@awez/api/react';
import { useI18n } from '@awez/i18n/react';
import { formatMoney, formatNumber, formatTime } from '@awez/logic';
import * as Dialog from '@radix-ui/react-dialog';
import { BadgeCheck, Clock, Loader, SearchX, Star, UserRound, XCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { type ReactNode, useEffect, useState } from 'react';

import { localeOf } from '@/components/bookings/booking-card';
import { ErrorState, failureOf } from '@/components/error-state';
import { FormSkeleton } from '@/components/publish/kit';
import { Button, LinkButton } from '@/components/ui/button';
import { ErrorNote, StatusNote } from '@/components/ui/notice';
import { Picture } from '@/components/ui/picture';
import { PushPrompt } from '@/components/push/push-prompt';
import { announce } from '@/lib/toast';
import { useOnline } from '@/lib/use-online';

type Urgent = NonNullable<UrgentRequest>;

/** `/urgent/[id]`: the request while craftsmen are asked, their offers, and the one chosen. */
export function UrgentScreen({ id }: { id: string }): ReactNode {
  const { t } = useI18n();
  const urgent = useUrgentRequest(id);

  if (urgent.isPending) {
    return <FormSkeleton />;
  }

  if (urgent.isError && (urgent.data === undefined || urgent.error.isGone)) {
    if (urgent.error.isNotFound || urgent.error.isForbidden) {
      return (
        <section className="flex flex-col items-center gap-3 rounded-xl bg-card p-6 text-center">
          <p className="text-muted">{t('urgent.notFound')}</p>
          <LinkButton href="/bookings">{t('bookings.title')}</LinkButton>
        </section>
      );
    }

    return <ErrorState failure={failureOf(urgent.error)} onRetry={() => void urgent.refetch()} />;
  }

  return <UrgentStage urgent={urgent.data ?? {}} />;
}

function UrgentStage({ urgent }: { urgent: Urgent }): ReactNode {
  const { t } = useI18n();
  const online = useOnline();
  const router = useRouter();
  const id = urgent.id ?? '';

  // Once a craftsman is chosen this is a booking like any other: its page has the rest.
  useEffect(() => {
    if (urgent.stage === 'accepted' && id !== '') {
      router.replace(`/bookings/${id}`);
    }
  }, [urgent.stage, id, router]);

  return (
    <div className="flex flex-col gap-4">
      {online ? null : <StatusNote>{t('state.offlineBanner')}</StatusNote>}
      {urgent.stage === 'searching' ? <Searching urgent={urgent} /> : null}
      {urgent.stage === 'searching' || urgent.stage === 'choosing' ? <PushPrompt /> : null}
      {urgent.stage === 'choosing' ? <Offers urgent={urgent} /> : null}
      {urgent.stage === 'unanswered' ? (
        <Ended icon={SearchX} title={t('urgent.unansweredTitle')} body={t('urgent.unanswered')} />
      ) : null}
      {urgent.stage === 'cancelled' ? <Ended icon={XCircle} title={t('urgent.cancelledTitle')} body={null} /> : null}
      {urgent.stage === 'accepted' ? <LinkButton href={`/bookings/${id}`}>{t('bookings.follow')}</LinkButton> : null}
      {urgent.allowed_actions?.includes('cancel') ? <CancelUrgent id={id} /> : null}
    </div>
  );
}

function Searching({ urgent }: { urgent: Urgent }): ReactNode {
  const { t, locale } = useI18n();
  const lang = localeOf(locale);

  return (
    <section aria-live="polite" className="flex flex-col items-center gap-3 rounded-xl bg-card p-6 text-center">
      <Loader aria-hidden="true" className="size-10 animate-spin text-green motion-reduce:animate-none" />
      <h2 className="text-lg font-bold">{t('urgent.searchingTitle')}</h2>
      {urgent.trade?.name ? <p>{t('urgent.searching', { trade: urgent.trade.name })}</p> : null}
      <p className="text-muted">{t('urgent.asked', { count: urgent.asked ?? 0 })}</p>
      <Details urgent={urgent} lang={lang} />
    </section>
  );
}

function Details({ urgent, lang }: { urgent: Urgent; lang: ReturnType<typeof localeOf> }): ReactNode {
  const { t } = useI18n();

  return (
    <p className="flex flex-wrap justify-center gap-x-3 gap-y-1 text-sm text-muted">
      {urgent.round && urgent.max_rounds ? (
        <span>
          {t('urgent.round', { round: formatNumber(urgent.round, lang), max: formatNumber(urgent.max_rounds, lang) })}
        </span>
      ) : null}
      {urgent.expires_at ? (
        <span className="inline-flex items-center gap-1">
          <Clock aria-hidden="true" className="size-4" />
          {t('urgent.until', { time: formatTime(urgent.expires_at, lang) })}
        </span>
      ) : null}
    </p>
  );
}

function Offers({ urgent }: { urgent: Urgent }): ReactNode {
  const { t, locale } = useI18n();
  const lang = localeOf(locale);
  const router = useRouter();
  const id = urgent.id ?? '';
  const accept = useAcceptUrgentOffer(id);
  const offers = urgent.offers ?? [];

  return (
    <section aria-live="polite" className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-bold">{t('urgent.offersTitle')}</h2>
        <p className="text-muted">{t('urgent.offers', { count: offers.length })}</p>
        <Details urgent={urgent} lang={lang} />
      </div>
      {accept.isError ? <ErrorNote>{accept.error.message || t('state.errorFallback')}</ErrorNote> : null}
      <ul className="flex flex-col gap-3">
        {offers.map((offer, index) => (
          <li key={offer.provider?.id ?? index}>
            <OfferCard
              offer={offer}
              busy={accept.isPending}
              onChoose={() => {
                const provider = offer.provider;

                if (!provider?.id) {
                  return;
                }

                accept.mutate(provider.id, {
                  onSuccess: () => {
                    announce(t('urgent.chosen', { name: provider.display_name ?? '' }));
                    router.push(`/bookings/${id}`);
                  },
                });
              }}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

function OfferCard({ offer, busy, onChoose }: { offer: UrgentOffer; busy: boolean; onChoose: () => void }): ReactNode {
  const { t, locale } = useI18n();
  const lang = localeOf(locale);
  const provider = offer.provider;
  const price = offer.price?.amount
    ? formatMoney({ amount: offer.price.amount, currency: offer.price.currency ?? 'EGP' }, lang)
    : null;

  return (
    <article className="flex flex-col gap-3 rounded-xl border border-line bg-card p-3.5">
      <div className="flex items-center gap-3">
        {provider?.avatar?.thumb_url ? (
          <Picture
            src={provider.avatar.thumb_url}
            alt=""
            width={48}
            height={48}
            className="size-12 shrink-0 rounded-full object-cover"
          />
        ) : (
          <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-green-light text-green">
            <UserRound aria-hidden="true" className="size-6" />
          </span>
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="inline-flex items-center gap-1 font-semibold">
            {provider?.display_name}
            {provider?.verified ? (
              <BadgeCheck aria-label={t('services.verified')} role="img" className="size-4.5 text-green" />
            ) : null}
          </span>
          <span className="inline-flex flex-wrap items-center gap-2 text-sm text-muted">
            {provider?.rating?.average ? (
              <span className="inline-flex items-center gap-1">
                <Star aria-hidden="true" className="size-4 fill-yellow text-yellow" />
                <span className="sr-only">{t('services.rating', { average: provider.rating.average })}</span>
                <span aria-hidden="true">{provider.rating.average}</span>
              </span>
            ) : null}
            {typeof provider?.jobs_done === 'number' ? (
              <span>{t('services.jobs', { count: provider.jobs_done })}</span>
            ) : null}
          </span>
        </div>
      </div>
      {provider?.badges && provider.badges.length > 0 ? (
        <span className="flex flex-wrap gap-1.5">
          {provider.badges.map((badge) =>
            badge === 'verified' || badge === 'quick_reply' || badge === 'many_jobs' || badge === 'top_rated' ? (
              <span
                key={badge}
                className="rounded-full bg-green-light px-2.5 py-1 text-xs font-semibold text-green-dark"
              >
                {t(`services.badges.${badge}`)}
              </span>
            ) : null,
          )}
        </span>
      ) : null}
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {typeof offer.eta_minutes === 'number' ? (
          <b>{t('urgent.eta', { minutes: formatNumber(offer.eta_minutes, lang) })}</b>
        ) : null}
        <span>{price ? t('urgent.price', { price }) : t('urgent.priceLater')}</span>
      </p>
      <div className="grid grid-cols-2 gap-2">
        <LinkButton look="outline" href={`/services/${provider?.id ?? ''}`}>
          {t('urgent.profile')}
        </LinkButton>
        <Button disabled={busy} onClick={onChoose}>
          {t('urgent.choose')}
        </Button>
      </div>
    </article>
  );
}

function Ended({ icon: Icon, title, body }: { icon: typeof SearchX; title: string; body: string | null }): ReactNode {
  const { t } = useI18n();

  return (
    <section className="flex flex-col items-center gap-3 rounded-xl bg-card p-6 text-center">
      <Icon aria-hidden="true" className="size-10 text-muted" />
      <h2 className="text-lg font-bold">{title}</h2>
      {body ? <p className="text-muted">{body}</p> : null}
      <LinkButton href="/urgent">{t('urgent.again')}</LinkButton>
      <LinkButton look="outline" href="/services">
        {t('urgent.findCraftsman')}
      </LinkButton>
    </section>
  );
}

function CancelUrgent({ id }: { id: string }): ReactNode {
  const { t } = useI18n();
  const [asking, setAsking] = useState(false);
  const cancel = useMoveBooking(id);

  return (
    <div className="flex flex-col gap-2">
      {cancel.isError ? <ErrorNote>{cancel.error.message || t('state.errorFallback')}</ErrorNote> : null}
      <Button look="outline" disabled={cancel.isPending} onClick={() => setAsking(true)}>
        {t('urgent.cancel')}
      </Button>
      <Dialog.Root open={asking} onOpenChange={setAsking}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-ink/50" />
          <Dialog.Content className="fixed inset-x-4 top-1/2 z-50 mx-auto flex max-w-md -translate-y-1/2 flex-col gap-3 rounded-xl bg-card p-5">
            <Dialog.Title className="text-lg font-bold">{t('urgent.cancelTitle')}</Dialog.Title>
            <Dialog.Description className="text-muted">{t('urgent.cancelBody')}</Dialog.Description>
            <div className="flex gap-2">
              <Button
                look="danger"
                className="flex-1"
                onClick={() => {
                  setAsking(false);
                  cancel.mutate({ move: 'cancel' }, { onSuccess: () => announce(t('bookings.cancelled')) });
                }}
              >
                {t('urgent.cancelYes')}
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
    </div>
  );
}
