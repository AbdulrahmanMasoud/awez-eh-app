import { createTranslator } from '@awez/i18n';
import { formatDate, formatMoney } from '@awez/logic';
import { BadgeCheck, Star } from 'lucide-react';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { Rating } from '@/components/browse/cards';
import { ContactButton } from '@/components/browse/contact';
import { Cover } from '@/components/browse/cover';
import {
  ActionBar,
  Body,
  DetailTop,
  Facts,
  Location,
  Section,
  counted,
  shareMetadata,
} from '@/components/browse/detail';
import { BookVisitButton } from '@/components/browse/viewing-button';
import { ErrorState } from '@/components/error-state';
import { areas, itemHref } from '@/lib/browse/areas';
import { loadProvider, loadReviews, viewer } from '@/server/browse';
import { Picture } from '@/components/ui/picture';

interface Props {
  readonly params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const loaded = await loadProvider(id);

  return loaded.ok
    ? shareMetadata({
        title: loaded.value.display_name ?? '',
        description: loaded.value.bio,
        path: itemHref('services', id),
        photo: loaded.value.work_photos?.[0] ?? loaded.value.avatar,
      })
    : {};
}

const money = (value: { amount?: string; currency?: string } | null | undefined, locale: 'ar' | 'en'): string | null =>
  value?.amount ? formatMoney({ amount: value.amount, currency: value.currency ?? 'EGP' }, locale) : null;

/** A craftsman: who they are, what they charge, their work and what residents said. */
export default async function ProviderPage({ params }: Props): Promise<ReactNode> {
  const { id } = await params;
  const { locale, signedIn } = await viewer();
  const t = createTranslator(locale);
  const [loaded, reviews] = await Promise.all([loadProvider(id), loadReviews(id)]);

  if (!loaded.ok) {
    return (
      <div className="p-4">
        <ErrorState failure={loaded.failure} />
      </div>
    );
  }

  const item = loaded.value;
  const trade = item.trades?.find((entry) => entry.is_primary) ?? item.trades?.[0];
  const work = (item.work_photos ?? []).filter((photo) => !photo.processing && photo.thumb_url);

  return (
    <article className="flex flex-col">
      <DetailTop
        area="services"
        id={id}
        title={item.display_name ?? ''}
        photos={[]}
        icon={areas.services.icon}
        saved={item.is_favorite === true}
        signedIn={signedIn}
        account={item.user_id ? { id: item.user_id, name: item.display_name ?? '' } : null}
        locale={locale}
        band
      />
      <Body>
        <header className="relative -mt-12 flex flex-col items-center gap-1.5 rounded-xl bg-card p-4 text-center">
          <Cover
            photo={item.avatar}
            alt=""
            icon={trade?.icon ?? areas.services.icon}
            tone={areas.services.tone}
            priority
            className="size-24 rounded-full border-4 border-card"
          />
          <h1 className="flex items-center gap-1 text-xl font-bold">
            {item.display_name}
            {item.verified ? (
              <BadgeCheck aria-label={t('services.verified')} role="img" className="size-5 text-green" />
            ) : null}
          </h1>
          <p className="text-muted">{item.trades?.map((entry) => entry.name).join(' · ')}</p>
          <Rating rating={item.rating} locale={locale} />
          <p className="flex flex-wrap justify-center gap-1.5">
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${item.is_available ? 'bg-green-light text-green-dark' : 'bg-background text-muted'}`}
            >
              {t(item.is_available ? 'services.available' : 'services.unavailable')}
            </span>
            {(item.badges ?? []).map((badge) => (
              <span key={badge} className="rounded-full bg-yellow/30 px-2.5 py-0.5 text-xs font-semibold text-ink">
                {t(`services.badges.${badge as 'quick_reply'}`)}
              </span>
            ))}
          </p>
        </header>

        <Section title={t('browse.details')}>
          <Facts
            locale={locale}
            facts={[
              {
                label: 'services.experience',
                value: item.years_experience ? t('services.years', { count: item.years_experience }) : null,
              },
              { label: 'services.jobsDone', value: counted(item.jobs_done, locale) },
              {
                label: 'services.radius',
                value: item.service_radius_km ? t('services.covers', { km: item.service_radius_km }) : null,
              },
              {
                label: 'services.since',
                value: item.member_since ? formatDate(item.member_since, locale) : null,
              },
            ]}
          />
          {item.bio ? <p className="whitespace-pre-line">{item.bio}</p> : null}
        </Section>

        {item.prices && item.prices.length > 0 ? (
          <Section title={t('services.prices')}>
            <ul className="flex flex-col divide-y divide-line">
              {item.prices.map((price, index) => {
                const from = money(price.price_from, locale);
                const to = money(price.price_to, locale);

                return (
                  <li key={price.id ?? index} className="flex justify-between gap-3 py-2">
                    <span>{price.label}</span>
                    <span className="font-semibold text-green">
                      {from && to
                        ? t('services.priceRange', { from, to })
                        : from
                          ? t('services.priceFrom', { price: from })
                          : ''}
                    </span>
                  </li>
                );
              })}
            </ul>
            <p className="text-sm text-muted">{t('services.pricesNote')}</p>
          </Section>
        ) : null}

        {work.length > 0 ? (
          <Section title={t('services.work')}>
            <ul className="grid grid-cols-3 gap-2">
              {work.map((photo, index) => (
                <li key={photo.id ?? index}>
                  <a href={photo.large_url ?? photo.thumb_url ?? ''} target="_blank" rel="noopener">
                    <Picture
                      src={photo.thumb_url ?? ''}
                      alt={t('browse.photoOf', { current: index + 1, total: work.length })}
                      width={photo.width ?? 480}
                      height={photo.height ?? 480}
                      className="aspect-square rounded-lg object-cover"
                    />
                  </a>
                </li>
              ))}
            </ul>
          </Section>
        ) : null}

        <Section title={t('services.reviews')}>
          {reviews.length === 0 ? (
            <p className="text-muted">{t('services.reviewsCount', { count: 0 })}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-line">
              {reviews.map((review, index) => (
                <li key={review.id ?? index} className="flex flex-col gap-1 py-3">
                  <p className="flex items-center justify-between gap-2">
                    <strong>{review.reviewer?.name}</strong>
                    <span
                      className="inline-flex items-center gap-0.5"
                      role="img"
                      aria-label={t('services.rating', { average: review.rating ?? 0 })}
                    >
                      {Array.from({ length: 5 }, (_, star) => (
                        <Star
                          key={star}
                          aria-hidden="true"
                          className={`size-3.5 ${star < (review.rating ?? 0) ? 'fill-yellow text-yellow' : 'text-line'}`}
                        />
                      ))}
                    </span>
                  </p>
                  {review.comment ? <p>{review.comment}</p> : null}
                  <p className="text-xs text-muted">
                    {review.created_at ? formatDate(review.created_at, locale) : null}
                    {review.edited ? ` · ${t('services.edited')}` : null}
                  </p>
                  {review.reply?.body ? (
                    <div className="ms-4 rounded-lg bg-background p-3 text-sm">
                      <p className="font-semibold">{t('services.reply')}</p>
                      <p>{review.reply.body}</p>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Location district={item.district?.name} location={item.location} locale={locale} />
      </Body>

      <ActionBar>
        <ContactButton area="services" id={id} signedIn={signedIn} />
        <BookVisitButton providerId={id} signedIn={signedIn} />
      </ActionBar>
    </article>
  );
}
