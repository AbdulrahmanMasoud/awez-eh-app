'use client';

import type { RequestReply } from '@awez/api';
import { useI18n } from '@awez/i18n/react';
import { type AppLocale, formatMoney, formatNumber, formatRelative } from '@awez/logic';
import { Building2, Clock, type LucideIcon, MessageCircle, Send, Sparkles, Store, Tag, Wrench } from 'lucide-react';
import Link from 'next/link';
import { type ReactNode, useState } from 'react';

/** The fields of a request every list and its page share; each list adds its own. */
export interface RequestLike {
  readonly id?: string;
  readonly area?: string;
  readonly trade?: { readonly name?: string } | null;
  readonly place_category?: { readonly name?: string } | null;
  readonly body?: string;
  readonly budget?: { readonly amount?: string; readonly currency?: string } | null;
  readonly district?: { readonly name?: string } | null;
  readonly status?: string;
  readonly created_at?: string;
  readonly mine?: boolean;
  readonly replies_count?: number;
  readonly views_count?: number;
  readonly new?: boolean;
  readonly my_reply?: RequestReply | null;
}

const areas = ['real_estate', 'services', 'places', 'marketplace', 'other'] as const;

export type KnownArea = (typeof areas)[number];

export function isKnownArea(area: string | undefined): area is KnownArea {
  return areas.some((known) => known === area);
}

const areaIcons: Readonly<Record<KnownArea, LucideIcon>> = {
  real_estate: Building2,
  services: Wrench,
  places: Store,
  marketplace: Tag,
  other: Sparkles,
};

export function localeOf(locale: string): AppLocale {
  return locale === 'en' ? 'en' : 'ar';
}

/** The time a screen was opened, so "how long ago" is drawn the same on every render. */
export function useOpenedAt(): Date {
  const [now] = useState(() => new Date());

  return now;
}

export function budgetText(budget: RequestLike['budget'], locale: AppLocale): string | null {
  return budget?.amount ? formatMoney({ amount: budget.amount, currency: budget.currency ?? 'EGP' }, locale) : null;
}

/** The area (and its trade or category) as the demo's tag. */
export function AreaTag({ request }: { request: RequestLike }): ReactNode {
  const { t } = useI18n();
  const area = request.area;
  const Icon = isKnownArea(area) ? areaIcons[area] : Sparkles;
  const named = request.trade?.name ?? request.place_category?.name;
  const label = isKnownArea(area) ? t(`requests.areas.${area}`) : (area ?? '');

  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-green-light px-2.5 py-1 text-xs font-semibold text-green-dark">
      <Icon aria-hidden="true" className="size-3.5" />
      {named ? `${label} · ${named}` : label}
    </span>
  );
}

const statusTones: Readonly<Record<string, string>> = {
  open: 'bg-green-light text-green-dark',
  closed: 'bg-line text-ink',
  expired: 'bg-line text-ink',
};

/** Open, closed or expired, as the API says. */
export function RequestStatus({ status }: { status: string | undefined }): ReactNode {
  const { t } = useI18n();

  if (status !== 'open' && status !== 'closed' && status !== 'expired') {
    return status ? <span className="text-xs">{status}</span> : null;
  }

  return (
    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusTones[status]}`}>
      {t(`requests.status.${status}`)}
    </span>
  );
}

/** What the card's button says: the demo's words, by whose request it is and whether it was answered. */
function actionOf(
  request: RequestLike,
): 'requests.seeReplies' | 'requests.seeYourReply' | 'requests.reply' | 'requests.offer' {
  if (request.mine) {
    return 'requests.seeReplies';
  }

  if (request.my_reply) {
    return 'requests.seeYourReply';
  }

  return request.area === 'places' || request.area === 'other' ? 'requests.reply' : 'requests.offer';
}

const cardLook = 'flex flex-col gap-2.5 rounded-xl border border-line bg-card p-3.5';

/**
 * The demo's request card: one link to the request's page. Someone else's request that is no
 * longer open cannot be read (the API answers 404), so its card is not a link and has no button:
 * it shows the status and the account's own reply.
 */
export function RequestCard({ request, now }: { request: RequestLike; now: Date }): ReactNode {
  const { t, locale } = useI18n();
  const lang = localeOf(locale);
  const budget = budgetText(request.budget, lang);
  const count = request.replies_count;
  const action = actionOf(request);
  const ActionIcon = request.mine || request.my_reply ? MessageCircle : Send;
  const readable = request.mine === true || request.status === undefined || request.status === 'open';

  const body = (
    <>
      <span className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex flex-wrap items-center gap-2">
          <AreaTag request={request} />
          {request.new ? (
            <span className="rounded-full bg-yellow px-2 py-0.5 text-xs font-bold text-ink">
              {t('requests.newMark')}
            </span>
          ) : null}
          {request.mine || !readable ? <RequestStatus status={request.status} /> : null}
        </span>
        {request.created_at ? (
          <span className="inline-flex items-center gap-1 text-xs text-muted">
            <Clock aria-hidden="true" className="size-3.5" />
            {formatRelative(request.created_at, lang, now)}
          </span>
        ) : null}
      </span>
      <span className="line-clamp-3 text-start leading-relaxed">{request.body}</span>
      {budget ? (
        <span className="text-sm">
          <span className="text-muted">{t('requests.budget')}: </span>
          <b>{budget}</b>
        </span>
      ) : null}
      {request.my_reply?.body ? (
        <span className="line-clamp-2 rounded-md bg-bg px-3 py-2 text-sm">
          <span className="font-semibold">{t('requests.yourReply')}: </span>
          {request.my_reply.body}
        </span>
      ) : null}
      <span className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-muted">
          {[
            typeof count === 'number' ? t('requests.replies', { count }) : null,
            request.mine && typeof request.views_count === 'number'
              ? `${t('requests.views')} ${t('requests.viewsCount', { count: formatNumber(request.views_count, lang) })}`
              : null,
            request.district?.name ?? null,
          ]
            .filter(Boolean)
            .join(' · ')}
        </span>
        {readable ? (
          <span className="inline-flex min-h-9 items-center gap-1.5 rounded-md bg-green px-3 text-sm font-semibold text-white">
            <ActionIcon aria-hidden="true" className="size-4" />
            {t(action)}
          </span>
        ) : null}
      </span>
    </>
  );

  if (!readable) {
    return <article className={cardLook}>{body}</article>;
  }

  return (
    <Link
      href={`/requests/${request.id ?? ''}`}
      className={`${cardLook} focus-visible:outline-2 focus-visible:outline-green`}
    >
      {body}
    </Link>
  );
}
