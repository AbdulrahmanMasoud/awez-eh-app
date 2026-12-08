import { createTranslator } from '@awez/i18n';
import { ShieldAlert } from 'lucide-react';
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
  shareMetadata,
} from '@/components/browse/detail';
import { ErrorState } from '@/components/error-state';
import { areas, itemHref } from '@/lib/browse/areas';
import { labelFor, labelsOf } from '@/lib/browse/labels';
import { loadMarketplaceOptions, loadUsedItem, viewer } from '@/server/browse';

interface Props {
  readonly params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const loaded = await loadUsedItem(id);

  return loaded.ok
    ? shareMetadata({
        title: loaded.value.title ?? '',
        description: loaded.value.description,
        path: itemHref('used', id),
        photo: loaded.value.photos?.[0],
      })
    : {};
}

/** A second-hand item: its photos, price, condition and seller, and the seller's number on request. */
export default async function UsedItemPage({ params }: Props): Promise<ReactNode> {
  const { id } = await params;
  const { locale, signedIn } = await viewer();
  const t = createTranslator(locale);
  const [loaded, options] = await Promise.all([loadUsedItem(id), loadMarketplaceOptions(locale)]);

  if (!loaded.ok) {
    return (
      <div className="p-4">
        <ErrorState failure={loaded.failure} />
      </div>
    );
  }

  const item = loaded.value;
  const value = options.ok ? options.value : {};
  const labels = labelsOf([...(value.categories ?? []), ...(value.conditions ?? [])], locale);
  const seller = item.seller;

  return (
    <article className="flex flex-col">
      <DetailTop
        area="used"
        id={id}
        title={item.title ?? ''}
        photos={item.photos ?? []}
        icon={areas.used.icon}
        saved={item.is_favorite === true}
        signedIn={signedIn}
        account={seller?.id ? { id: seller.id, name: seller.name ?? '' } : null}
        locale={locale}
      />
      <Body>
        <header className="flex flex-col gap-1.5 rounded-xl bg-card p-4">
          <p className="flex flex-wrap gap-1.5">
            <span className="rounded-full bg-purple-light px-2.5 py-0.5 text-xs font-semibold text-purple">
              {labelFor(labels, item.category)}
            </span>
            <span className="rounded-full bg-background px-2.5 py-0.5 text-xs font-semibold text-muted">
              {t(item.negotiable ? 'used.negotiable' : 'used.fixedPrice')}
            </span>
          </p>
          <h1 className="text-xl font-bold">{item.title}</h1>
          <Price price={item.price} locale={locale} className="text-2xl" />
          <Posted at={item.published_at} views={item.views_count} locale={locale} />
        </header>

        <Section title={t('browse.details')}>
          <Facts
            locale={locale}
            facts={[
              { label: 'used.condition', value: item.condition ? labelFor(labels, item.condition) : null },
              { label: 'used.category', value: item.category ? labelFor(labels, item.category) : null },
            ]}
          />
          {item.description ? <p className="whitespace-pre-line">{item.description}</p> : null}
        </Section>

        <Location district={item.district?.name} location={item.location} locale={locale} />

        {seller ? (
          <Person
            title={t('used.seller')}
            name={seller.name}
            avatarUrl={seller.avatar_url}
            memberSince={seller.member_since}
            confirmed={seller.has_confirmed_phone}
            locale={locale}
          />
        ) : null}

        <p className="flex gap-2 rounded-xl bg-yellow/25 p-3 text-sm">
          <ShieldAlert aria-hidden="true" className="size-5 shrink-0" />
          {t('used.tip')}
        </p>
      </Body>

      <ActionBar>
        <ContactButton area="used" id={id} signedIn={signedIn} />
      </ActionBar>
    </article>
  );
}
