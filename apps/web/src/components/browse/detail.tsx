import type { Photo } from '@awez/api';
import { type Locale, type MessageKey, createTranslator } from '@awez/i18n';
import { formatDate, formatNumber, formatRelative } from '@awez/logic';
import { BadgeCheck, ChevronRight, Eye, MapPin, Navigation, UserRound } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { type Area, areas } from '@/lib/browse/areas';

import { Cover } from './cover';
import { FavoriteButton } from './favorite-button';
import { MoreActions } from './more-actions';
import { ShareButton } from './share-button';

const round = 'flex size-11 items-center justify-center rounded-full bg-card/95 text-ink shadow-sm';

/**
 * The top of an item's page: its photos side by side (scrolled by hand, no script), with back,
 * share, save and "more" over them. The first photo is the page's largest paint, so it is not lazy.
 */
export function DetailTop({
  area,
  id,
  title,
  photos,
  icon,
  saved,
  signedIn,
  account,
  locale,
  band = false,
}: {
  area: Area;
  id: string;
  title: string;
  photos: readonly Photo[];
  icon: string;
  saved: boolean;
  signedIn: boolean;
  account: { id: string; name: string } | null;
  locale: Locale;
  /** A person's page opens on their face, not on a gallery: a short band holds the buttons. */
  band?: boolean;
}): ReactNode {
  const t = createTranslator(locale);
  const ready = photos.filter((photo) => !photo.processing && photo.large_url);
  const { path, tone, favorite } = areas[area];

  return (
    <div className="relative">
      {band ? (
        <div className={`h-20 ${tone}`} />
      ) : ready.length === 0 ? (
        <Cover photo={null} alt="" icon={icon} tone={tone} className="aspect-[4/3] w-full" />
      ) : (
        <ul
          aria-label={t('browse.photos')}
          className="flex aspect-[4/3] snap-x snap-mandatory overflow-x-auto bg-ink [scrollbar-width:none]"
        >
          {ready.map((photo, index) => (
            <li key={photo.id ?? index} className="relative w-full shrink-0 snap-center">
              <Image
                src={photo.large_url ?? ''}
                alt={t('browse.photoOf', { current: index + 1, total: ready.length })}
                width={photo.width ?? 1600}
                height={photo.height ?? 1200}
                sizes="(max-width: 576px) 100vw, 576px"
                unoptimized
                priority={index === 0}
                className="size-full object-cover"
              />
              {ready.length > 1 ? (
                <span className="absolute bottom-3 start-3 rounded-full bg-ink/70 px-2.5 py-0.5 text-xs font-semibold text-white">
                  {t('browse.photoCount', { current: index + 1, total: ready.length })}
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      <div className="absolute inset-x-3 top-3 flex items-center gap-2">
        <Link href={path} aria-label={t('state.back')} className={round}>
          <span aria-hidden="true" className="flex ltr:rotate-180">
            <ChevronRight className="size-6" />
          </span>
        </Link>
        <span className="sr-only">{title}</span>
        <div className="ms-auto flex gap-2">
          <ShareButton area={area} id={id} className={round} />
          <FavoriteButton type={favorite} id={id} saved={saved} signedIn={signedIn} className={round} />
          <MoreActions type={favorite} id={id} account={account} signedIn={signedIn} backHref={path} />
        </div>
      </div>
    </div>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }): ReactNode {
  return (
    <section className="flex flex-col gap-2.5 rounded-xl bg-card p-4">
      <h2 className="font-bold">{title}</h2>
      {children}
    </section>
  );
}

export interface Fact {
  readonly label: MessageKey;
  readonly value: string | null | undefined;
}

/** A table of what the API says about the item; what it does not say is left out, not shown as a dash. */
export function Facts({ facts, locale }: { facts: readonly Fact[]; locale: Locale }): ReactNode {
  const t = createTranslator(locale);
  const shown = facts.filter((fact): fact is Fact & { value: string } => Boolean(fact.value));

  return shown.length === 0 ? null : (
    <dl className="grid grid-cols-2 gap-2">
      {shown.map((fact) => (
        <div key={fact.label} className="flex flex-col rounded-lg bg-background px-3 py-2">
          <dt className="text-xs text-muted">{t(fact.label)}</dt>
          <dd className="font-semibold">{fact.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export const yesNo = (value: boolean | null | undefined, locale: Locale): string | null =>
  value === null || value === undefined ? null : createTranslator(locale)(value ? 'browse.yes' : 'browse.no');

export const counted = (value: number | null | undefined, locale: Locale): string | null =>
  value === null || value === undefined ? null : formatNumber(value, locale);

/** When it was posted and how often it was seen. */
export function Posted({
  at,
  views,
  locale,
}: {
  at: string | null | undefined;
  views?: number | null | undefined;
  locale: Locale;
}): ReactNode {
  const t = createTranslator(locale);

  return (
    <p className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted">
      {at ? <span>{t('browse.published', { when: formatRelative(at, locale, new Date()) })}</span> : null}
      {views !== null && views !== undefined ? (
        <span className="inline-flex items-center gap-1">
          <Eye aria-hidden="true" className="size-4" />
          {t('browse.views', { count: views })}
        </span>
      ) : null}
    </p>
  );
}

/**
 * Where it is. A listing's spot is rounded by the API, so the page says so and offers no
 * directions; a place's spot is exact and opens in the resident's maps app.
 */
export function Location({
  district,
  note,
  location,
  locale,
}: {
  district: string | null | undefined;
  note?: string | null | undefined;
  location: { lat?: number; lng?: number; exact?: boolean } | null | undefined;
  locale: Locale;
}): ReactNode {
  const t = createTranslator(locale);
  const exact = location?.exact === true && location.lat !== undefined && location.lng !== undefined;

  return (
    <Section title={t('browse.location')}>
      <p className="flex items-center gap-2">
        <MapPin aria-hidden="true" className="size-4.5 shrink-0 text-green" />
        {[district, note].filter(Boolean).join(' · ')}
      </p>
      {exact ? (
        <a
          href={`https://www.google.com/maps/dir/?api=1&destination=${location.lat},${location.lng}`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-11 items-center gap-2 self-start rounded-full bg-green-light px-4 text-sm font-semibold text-green-dark"
        >
          <Navigation aria-hidden="true" className="size-4" />
          {t('browse.directions')}
        </a>
      ) : location ? (
        <p className="text-sm text-muted">{t('browse.locationApprox')}</p>
      ) : null}
    </Section>
  );
}

/** The person behind a listing, as the API shows them: never a number, never more than it gives. */
export function Person({
  title,
  name,
  avatarUrl,
  memberSince,
  confirmed,
  locale,
}: {
  title: string;
  name: string | null | undefined;
  avatarUrl: string | null | undefined;
  memberSince: string | null | undefined;
  confirmed: boolean | null | undefined;
  locale: Locale;
}): ReactNode {
  const t = createTranslator(locale);

  return (
    <Section title={title}>
      <div className="flex items-center gap-3">
        {avatarUrl ? (
          <Image
            src={avatarUrl}
            alt=""
            width={48}
            height={48}
            unoptimized
            className="size-12 rounded-full object-cover"
          />
        ) : (
          <span className="flex size-12 items-center justify-center rounded-full bg-green-light text-green">
            <UserRound aria-hidden="true" className="size-6" />
          </span>
        )}
        <div className="flex flex-col">
          <p className="font-semibold">{name}</p>
          {memberSince ? (
            <p className="text-sm text-muted">{t('browse.memberSince', { date: formatDate(memberSince, locale) })}</p>
          ) : null}
          {confirmed ? (
            <p className="inline-flex items-center gap-1 text-sm text-green">
              <BadgeCheck aria-hidden="true" className="size-4" />
              {t('browse.phoneConfirmed')}
            </p>
          ) : null}
        </div>
      </div>
    </Section>
  );
}

/** The page's main action, kept in reach above the bottom navigation. */
export function ActionBar({ children }: { children: ReactNode }): ReactNode {
  return (
    <div className="sticky bottom-20 z-20 mx-3 mt-4 flex items-start gap-2 rounded-xl bg-card p-3 shadow-lg">
      {children}
    </div>
  );
}

export function Body({ children }: { children: ReactNode }): ReactNode {
  return <div className="flex flex-col gap-3 px-3 pt-3">{children}</div>;
}

/** A page's Open Graph: its title, a line of its text, its first photo when it has one. */
export function shareMetadata({
  title,
  description,
  path,
  photo,
}: {
  title: string;
  description: string | null | undefined;
  path: string;
  photo: Photo | null | undefined;
}): {
  title: string;
  description?: string;
  alternates: { canonical: string };
  openGraph: Record<string, unknown>;
} {
  const text = (description ?? '').replace(/\s+/g, ' ').trim().slice(0, 160);

  return {
    title,
    ...(text ? { description: text } : {}),
    alternates: { canonical: path },
    openGraph: {
      title,
      ...(text ? { description: text } : {}),
      url: path,
      ...(photo?.large_url
        ? { images: [{ url: photo.large_url, width: photo.width ?? undefined, height: photo.height ?? undefined }] }
        : {}),
    },
  };
}
