import type { Place, Property, Provider, UsedItem } from '@awez/api';
import { type Locale, createTranslator } from '@awez/i18n';
import { formatDistance, formatMoney, formatNumber } from '@awez/logic';
import { BadgeCheck, MapPin, ShieldCheck, Star } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { areas, itemHref } from '@/lib/browse/areas';
import { labelFor } from '@/lib/browse/labels';

import { Cover } from './cover';
import { FavoriteButton } from './favorite-button';

/*
 * The demo's cards, drawn on the server. The whole card is one link (its title, stretched over
 * the card); the heart sits above it as its own button, so neither is inside the other.
 */

export interface CardContext {
  readonly locale: Locale;
  readonly signedIn: boolean;
  /** The API's names for its values (purpose, type, condition…), by value. */
  readonly labels?: ReadonlyMap<string, string>;
}

const stretched = 'after:absolute after:inset-0 after:content-[""] focus-visible:outline-none';
const card =
  'relative flex flex-col overflow-hidden rounded-xl bg-card focus-within:outline-3 focus-within:outline-ink';

function Heart({
  area,
  id,
  saved,
  signedIn,
}: {
  area: keyof typeof areas;
  id: string;
  saved: boolean;
  signedIn: boolean;
}): ReactNode {
  return (
    <div className="absolute end-2 top-2 z-10">
      <FavoriteButton type={areas[area].favorite} id={id} saved={saved} signedIn={signedIn} />
    </div>
  );
}

export function Price({
  price,
  period,
  locale,
  className = 'text-lg',
}: {
  price: { amount?: string; currency?: string } | null | undefined;
  period?: string | null | undefined;
  locale: Locale;
  className?: string;
}): ReactNode {
  if (!price?.amount) {
    return null;
  }

  const t = createTranslator(locale);

  return (
    <p className={`font-bold text-green ${className}`}>
      {formatMoney({ amount: price.amount, currency: price.currency ?? 'EGP' }, locale)}
      {period ? (
        <small className="ms-1 text-sm font-normal text-muted">
          {t(period === 'yearly' ? 'realEstate.perYear' : 'realEstate.perMonth')}
        </small>
      ) : null}
    </p>
  );
}

export function Distance({ meters, locale }: { meters: number | undefined; locale: Locale }): ReactNode {
  return meters === undefined ? null : (
    <span className="inline-flex items-center gap-1">
      <MapPin aria-hidden="true" className="size-3.5" />
      {formatDistance(meters, locale)}
    </span>
  );
}

export function PropertyCard({ item, context }: { item: Property; context: CardContext }): ReactNode {
  const t = createTranslator(context.locale);
  const labels = context.labels ?? new Map<string, string>();
  const id = item.id ?? '';
  const facts = [
    item.area_m2 ? t('realEstate.areaValue', { value: formatNumber(item.area_m2, context.locale) }) : null,
    item.bedrooms ? t('realEstate.rooms', { count: item.bedrooms }) : null,
    item.district?.name,
  ].filter(Boolean);

  return (
    <article className={card} data-brokered={item.brokered ? 'true' : 'false'}>
      <Cover
        photo={item.photos?.[0]}
        alt=""
        icon={areas['real-estate'].icon}
        tone={areas['real-estate'].tone}
        className="aspect-[16/10] w-full"
      />
      <Heart area="real-estate" id={id} saved={item.is_favorite === true} signedIn={context.signedIn} />
      <div className="flex flex-col gap-1 p-3.5">
        <p className="flex flex-wrap gap-1.5">
          <span className="rounded-full bg-blue-light px-2.5 py-0.5 text-xs font-semibold text-blue">
            {labelFor(labels, item.purpose)} · {labelFor(labels, item.type)}
          </span>
          {item.brokered ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-green-light px-2.5 py-0.5 text-xs font-semibold text-green">
              <ShieldCheck aria-hidden="true" className="size-3.5" />
              {t('realEstate.viaUs')}
            </span>
          ) : null}
        </p>
        <Price price={item.price} period={item.purpose === 'rent' ? item.rent_period : null} locale={context.locale} />
        <h3 className="line-clamp-2 font-semibold">
          <Link href={itemHref('real-estate', id)} className={stretched}>
            {item.title}
          </Link>
        </h3>
        <p className="text-sm text-muted">{facts.join(' · ')}</p>
      </div>
    </article>
  );
}

export function Rating({ rating, locale }: { rating: Provider['rating']; locale: Locale }): ReactNode {
  const t = createTranslator(locale);

  if (!rating?.average) {
    return <span className="text-sm text-muted">{t('services.reviewsCount', { count: 0 })}</span>;
  }

  return (
    <span className="inline-flex items-center gap-1 text-sm text-muted">
      <Star aria-hidden="true" className="size-4 fill-yellow text-yellow" />
      <span className="sr-only">{t('services.rating', { average: rating.average })}</span>
      <strong aria-hidden="true" className="text-ink">
        {rating.average}
      </strong>
      ({t('services.reviewsCount', { count: rating.count ?? 0 })})
    </span>
  );
}

export function ProviderCard({ item, context }: { item: Provider; context: CardContext }): ReactNode {
  const t = createTranslator(context.locale);
  const id = item.id ?? '';
  const trade = item.trades?.find((entry) => entry.is_primary) ?? item.trades?.[0];
  const badge = item.badges?.find((name) => name !== 'verified');

  return (
    <article className={`${card} flex-row items-start gap-3 p-3`}>
      <Cover
        photo={item.avatar}
        alt=""
        icon={trade?.icon ?? areas.services.icon}
        tone={areas.services.tone}
        className="size-14 shrink-0 rounded-full"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1 pe-12">
        <h3 className="flex items-center gap-1 font-semibold">
          <Link href={itemHref('services', id)} className={`truncate ${stretched}`}>
            {item.display_name}
          </Link>
          {item.verified ? (
            <BadgeCheck aria-label={t('services.verified')} role="img" className="size-4.5 shrink-0 text-green" />
          ) : null}
        </h3>
        <p className="text-sm text-muted">
          {[trade?.name, item.years_experience ? t('services.years', { count: item.years_experience }) : null]
            .filter(Boolean)
            .join(' · ')}
        </p>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Rating rating={item.rating} locale={context.locale} />
          {item.is_available ? (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-green">
              <span aria-hidden="true" className="size-2 rounded-full bg-success" />
              {t('services.available')}
            </span>
          ) : null}
          {badge ? (
            <span className="rounded-full bg-green-light px-2 py-0.5 text-xs font-semibold text-green-dark">
              {t(`services.badges.${badge as 'quick_reply'}`)}
            </span>
          ) : null}
        </p>
      </div>
      <Heart area="services" id={id} saved={item.is_favorite === true} signedIn={context.signedIn} />
    </article>
  );
}

export function Opening({ opening, locale }: { opening: Place['opening']; locale: Locale }): ReactNode {
  const t = createTranslator(locale);

  if (!opening || (opening.is_open !== true && opening.is_open !== false)) {
    return null;
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-semibold ${opening.is_open ? 'text-green' : 'text-danger'}`}
    >
      <span aria-hidden="true" className={`size-2 rounded-full ${opening.is_open ? 'bg-success' : 'bg-danger'}`} />
      {t(opening.is_open ? 'places.open' : 'places.closed')}
      {opening.label ? <span className="font-normal text-muted">· {opening.label}</span> : null}
    </span>
  );
}

export function PlaceCard({ item, context }: { item: Place; context: CardContext }): ReactNode {
  const id = item.id ?? '';

  return (
    <article className={`${card} flex-row items-start gap-3 p-3`}>
      <Cover
        photo={item.logo ?? item.cover}
        alt=""
        icon={item.category?.icon ?? areas.places.icon}
        tone={areas.places.tone}
        className="size-20 shrink-0 rounded-lg"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1 pe-12">
        <h3 className="font-semibold">
          <Link href={itemHref('places', id)} className={stretched}>
            {item.name}
          </Link>
        </h3>
        <p className="flex flex-wrap gap-x-2 text-sm text-muted">
          {[item.category?.name, item.district?.name].filter(Boolean).join(' · ')}
          <Distance meters={item.distance_m} locale={context.locale} />
        </p>
        <Opening opening={item.opening} locale={context.locale} />
      </div>
      <Heart area="places" id={id} saved={item.is_favorite === true} signedIn={context.signedIn} />
    </article>
  );
}

export function UsedCard({ item, context }: { item: UsedItem; context: CardContext }): ReactNode {
  const t = createTranslator(context.locale);
  const labels = context.labels ?? new Map<string, string>();
  const id = item.id ?? '';

  return (
    <article className={card}>
      <Cover
        photo={item.photos?.[0]}
        alt=""
        icon={areas.used.icon}
        tone={areas.used.tone}
        className="aspect-square w-full"
      />
      <Heart area="used" id={id} saved={item.is_favorite === true} signedIn={context.signedIn} />
      <div className="flex flex-col gap-1 p-3">
        <Price price={item.price} locale={context.locale} className="text-md" />
        <h3 className="line-clamp-2 text-sm font-semibold">
          <Link href={itemHref('used', id)} className={stretched}>
            {item.title}
          </Link>
        </h3>
        <p className="flex flex-wrap gap-x-2 text-xs text-muted">
          {[labelFor(labels, item.condition), item.negotiable ? t('used.negotiable') : null, item.district?.name]
            .filter(Boolean)
            .join(' · ')}
          <Distance meters={item.distance_m} locale={context.locale} />
        </p>
      </div>
    </article>
  );
}
