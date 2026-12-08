import { createTranslator } from '@awez/i18n';
import { cairoWeekday, formatClock, formatDate, formatMoney, weekFromSaturday } from '@awez/logic';
import { Bike, Store, Tag } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { Opening } from '@/components/browse/cards';
import { ContactLinks } from '@/components/browse/contact';
import { Cover } from '@/components/browse/cover';
import { ActionBar, Body, DetailTop, Location, Section, shareMetadata } from '@/components/browse/detail';
import { ErrorState } from '@/components/error-state';
import { areas, itemHref } from '@/lib/browse/areas';
import { loadPlace, viewer } from '@/server/browse';

interface Props {
  readonly params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const loaded = await loadPlace(id);

  return loaded.ok
    ? shareMetadata({
        title: loaded.value.name ?? '',
        description: loaded.value.description ?? loaded.value.category?.name,
        path: itemHref('places', id),
        photo: loaded.value.cover ?? loaded.value.photos?.[0] ?? loaded.value.logo,
      })
    : {};
}

/**
 * A place: whether it is open now (the API decides), its week, offers and menu. A place's
 * number is public, so it is shown at once, with no "show the number" step.
 */
export default async function PlacePage({ params }: Props): Promise<ReactNode> {
  const { id } = await params;
  const { locale, signedIn } = await viewer();
  const t = createTranslator(locale);
  const loaded = await loadPlace(id);

  if (!loaded.ok) {
    return (
      <div className="p-4">
        <ErrorState failure={loaded.failure} />
      </div>
    );
  }

  const item = loaded.value;
  const today = cairoWeekday(new Date());
  const hours = item.hours ?? [];
  const photos = [...(item.cover ? [item.cover] : []), ...(item.photos ?? [])];
  const sections = (item.items ?? []).filter((section) => (section.items ?? []).length > 0);

  return (
    <article className="flex flex-col">
      <DetailTop
        area="places"
        id={id}
        title={item.name ?? ''}
        photos={photos}
        icon={item.category?.icon ?? areas.places.icon}
        saved={item.is_favorite === true}
        signedIn={signedIn}
        account={item.owner_id ? { id: item.owner_id, name: item.name ?? '' } : null}
        locale={locale}
      />
      <Body>
        <header className="flex items-start gap-3 rounded-xl bg-card p-4">
          <Cover
            photo={item.logo}
            alt=""
            icon={item.category?.icon ?? areas.places.icon}
            tone={areas.places.tone}
            className="size-16 shrink-0 rounded-lg"
          />
          <div className="flex flex-col gap-1">
            <h1 className="text-xl font-bold">{item.name}</h1>
            <p className="text-sm text-muted">
              {[item.category?.parent?.name, item.category?.name].filter(Boolean).join(' · ')}
            </p>
            <Opening opening={item.opening} locale={locale} />
            <p className="flex flex-wrap gap-1.5 pt-1">
              {item.delivers ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-green-light px-2.5 py-0.5 text-xs font-semibold text-green-dark">
                  <Bike aria-hidden="true" className="size-3.5" />
                  {t('places.delivers')}
                </span>
              ) : null}
              {item.has_offers ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-orange-light px-2.5 py-0.5 text-xs font-semibold text-orange">
                  <Tag aria-hidden="true" className="size-3.5" />
                  {t('places.hasOffers')}
                </span>
              ) : null}
            </p>
          </div>
        </header>

        {item.description ? (
          <Section title={t('browse.description')}>
            <p className="whitespace-pre-line">{item.description}</p>
          </Section>
        ) : null}

        {item.offers && item.offers.length > 0 ? (
          <Section title={t('places.offers')}>
            <ul className="flex flex-col gap-2">
              {item.offers.map((offer, index) => (
                <li key={offer.id ?? index} className="rounded-lg bg-orange-light p-3">
                  <p className="font-semibold">{offer.title}</p>
                  {offer.description ? <p className="text-sm">{offer.description}</p> : null}
                  {offer.ends_at ? (
                    <p className="text-xs text-muted">
                      {t('places.offerUntil', { date: formatDate(offer.ends_at, locale) })}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          </Section>
        ) : null}

        <Section title={t('places.hours')}>
          {item.opening?.always_open ? (
            <p>{t('places.alwaysOpen')}</p>
          ) : (
            <table className="w-full text-sm">
              <tbody>
                {weekFromSaturday.map((weekday) => {
                  const day = hours.filter((entry) => entry.weekday === weekday);

                  return (
                    <tr
                      key={weekday}
                      aria-current={weekday === today ? 'date' : undefined}
                      className={weekday === today ? 'font-bold' : ''}
                    >
                      <th scope="row" className="py-1 text-start font-[inherit]">
                        {t(`places.weekdays.d${weekday as 0}`)}
                      </th>
                      <td className="py-1 text-end">
                        {day.length === 0
                          ? t('places.closedDay')
                          : day.map((entry, index) => (
                              // Each time is its own run, so "from – to" reads in the page's direction.
                              <span key={index} className="block">
                                <bdi>{formatClock(entry.opens_at ?? '', locale)}</bdi> –{' '}
                                <bdi>{formatClock(entry.closes_at ?? '', locale)}</bdi>
                              </span>
                            ))}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </Section>

        {sections.length > 0 ? (
          <Section title={t('places.items')}>
            {sections.map((section, index) => (
              <div key={section.section ?? index} className="flex flex-col gap-1">
                {section.section ? <h3 className="font-semibold text-muted">{section.section}</h3> : null}
                <ul className="flex flex-col divide-y divide-line">
                  {(section.items ?? []).map((entry, row) => (
                    <li key={entry.id ?? row} className="flex items-start justify-between gap-3 py-2">
                      <div>
                        <p className={entry.is_available === false ? 'text-muted line-through' : ''}>{entry.name}</p>
                        {entry.description ? <p className="text-xs text-muted">{entry.description}</p> : null}
                        {entry.is_available === false ? (
                          <p className="text-xs text-danger">{t('places.itemUnavailable')}</p>
                        ) : null}
                      </div>
                      {entry.price?.amount ? (
                        <span className="shrink-0 font-semibold text-green">
                          {formatMoney({ amount: entry.price.amount, currency: entry.price.currency ?? 'EGP' }, locale)}
                        </span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </Section>
        ) : null}

        <Location district={item.district?.name} note={item.address_note} location={item.location} locale={locale} />

        {item.claimable ? (
          <Link
            href={`/places/${id}/claim`}
            className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-dashed border-green p-3 text-sm font-semibold text-green-dark"
          >
            <Store aria-hidden="true" className="size-4" />
            {t('claim.offer')}
          </Link>
        ) : null}
      </Body>

      {item.phone || item.whatsapp_url ? (
        <ActionBar>
          <ContactLinks phone={item.phone} whatsappUrl={item.whatsapp_url} />
        </ActionBar>
      ) : null}
    </article>
  );
}
