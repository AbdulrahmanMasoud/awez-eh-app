import { createTranslator } from '@awez/i18n';
import { formatNumber } from '@awez/logic';
import { ShieldCheck } from 'lucide-react';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { Price } from '@/components/browse/cards';
import { ContactButton } from '@/components/browse/contact';
import {
  ActionBar,
  Body,
  DetailTop,
  Facts,
  Location,
  Person,
  Posted,
  Section,
  counted,
  shareMetadata,
  yesNo,
} from '@/components/browse/detail';
import { ViewingButton } from '@/components/browse/viewing-button';
import { ErrorState } from '@/components/error-state';
import { areas, itemHref } from '@/lib/browse/areas';
import { labelFor, labelsOf } from '@/lib/browse/labels';
import { loadProperty, loadRealEstateOptions, viewer } from '@/server/browse';

interface Props {
  readonly params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const loaded = await loadProperty(id);

  return loaded.ok
    ? shareMetadata({
        title: loaded.value.title ?? '',
        description: loaded.value.description,
        path: itemHref('real-estate', id),
        photo: loaded.value.photos?.[0],
      })
    : {};
}

/**
 * A property. A brokered one (`brokered: true`) is the platform's: no advertiser, no number,
 * no "block" — only a viewing request (CLAUDE.md rule 4). The API already hides the owner; this
 * page adds no other way to them.
 */
export default async function PropertyPage({ params }: Props): Promise<ReactNode> {
  const { id } = await params;
  const { locale, signedIn } = await viewer();
  const t = createTranslator(locale);
  const [loaded, options] = await Promise.all([loadProperty(id), loadRealEstateOptions(locale)]);

  if (!loaded.ok) {
    return (
      <div className="p-4">
        <ErrorState failure={loaded.failure} />
      </div>
    );
  }

  const item = loaded.value;
  const value = options.ok ? options.value : {};
  const labels = labelsOf(
    [...(value.purposes ?? []), ...(value.types ?? []), ...(value.finishings ?? []), ...(value.rent_periods ?? [])],
    locale,
  );
  const brokered = item.brokered === true;
  const advertiser = item.advertiser;

  return (
    <article data-brokered={brokered ? 'true' : 'false'} className="flex flex-col">
      <DetailTop
        area="real-estate"
        id={id}
        title={item.title ?? ''}
        photos={item.photos ?? []}
        icon={areas['real-estate'].icon}
        saved={item.is_favorite === true}
        signedIn={signedIn}
        account={brokered || !advertiser?.id ? null : { id: advertiser.id, name: advertiser.name ?? '' }}
        locale={locale}
      />
      <Body>
        <header className="flex flex-col gap-1.5 rounded-xl bg-card p-4">
          <p className="flex flex-wrap gap-1.5">
            <span className="rounded-full bg-blue-light px-2.5 py-0.5 text-xs font-semibold text-blue">
              {labelFor(labels, item.purpose)} · {labelFor(labels, item.type)}
            </span>
            {brokered ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-green-light px-2.5 py-0.5 text-xs font-semibold text-green">
                <ShieldCheck aria-hidden="true" className="size-3.5" />
                {t('realEstate.viaUs')}
              </span>
            ) : null}
          </p>
          <h1 className="text-xl font-bold">{item.title}</h1>
          <Price
            price={item.price}
            period={item.purpose === 'rent' ? item.rent_period : null}
            locale={locale}
            className="text-2xl"
          />
          <Posted at={item.published_at} views={item.views_count} locale={locale} />
        </header>

        {brokered ? (
          <aside className="flex gap-3 rounded-xl bg-green-light p-4 text-green-dark">
            <ShieldCheck aria-hidden="true" className="size-6 shrink-0" />
            <div>
              <h2 className="font-bold">{t('realEstate.brokeredTitle')}</h2>
              <p className="text-sm">{t('realEstate.brokeredBody')}</p>
            </div>
          </aside>
        ) : null}

        <Section title={t('browse.details')}>
          <Facts
            locale={locale}
            facts={[
              {
                label: 'realEstate.area',
                value: item.area_m2 ? t('realEstate.areaValue', { value: formatNumber(item.area_m2, locale) }) : null,
              },
              { label: 'realEstate.bedrooms', value: counted(item.bedrooms, locale) },
              { label: 'realEstate.bathrooms', value: counted(item.bathrooms, locale) },
              { label: 'realEstate.floor', value: counted(item.floor, locale) },
              { label: 'realEstate.furnished', value: yesNo(item.furnished, locale) },
              { label: 'realEstate.finishing', value: item.finishing ? labelFor(labels, item.finishing) : null },
            ]}
          />
        </Section>

        {item.description ? (
          <Section title={t('browse.description')}>
            <p className="whitespace-pre-line">{item.description}</p>
          </Section>
        ) : null}

        <Location district={item.district?.name} note={item.address_note} location={item.location} locale={locale} />

        {brokered || !advertiser ? null : (
          <Person
            title={t('realEstate.advertiser')}
            name={advertiser.name}
            avatarUrl={advertiser.avatar_url}
            memberSince={advertiser.member_since}
            confirmed={advertiser.has_confirmed_phone}
            locale={locale}
          />
        )}
      </Body>

      <ActionBar>
        {brokered ? null : <ContactButton area="real-estate" id={id} signedIn={signedIn} />}
        <ViewingButton propertyId={id} signedIn={signedIn} secondary={!brokered} />
      </ActionBar>
    </article>
  );
}
