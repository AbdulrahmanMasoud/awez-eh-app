import { type Locale, type MessageKey, createTranslator } from '@awez/i18n';
import { shortMoney } from '@awez/logic';
import type { ReactNode } from 'react';

import type { Area } from '@/lib/browse/areas';
import type { ListState } from '@/lib/browse/filters';
import { labelsOf, nameOf } from '@/lib/browse/labels';
import {
  type Loaded,
  type Rows,
  loadMarketplaceOptions,
  loadPlaces,
  loadPlacesOptions,
  loadProperties,
  loadProviders,
  loadRealEstateOptions,
  loadServicesOptions,
  loadUsedItems,
} from '@/server/browse';

import { type CardContext, PlaceCard, PropertyCard, ProviderCard, UsedCard } from './cards';

/** One field of a list's filter form. Its choices are the API's own lists. */
export type Field =
  | { kind: 'select'; name: string; label: MessageKey; choices: readonly Choice[] }
  | { kind: 'number'; name: string; label: MessageKey }
  | { kind: 'flag'; name: string; label: MessageKey };

export interface Choice {
  readonly value: string;
  readonly label: string;
}

/** A pin of the map: where, what it says, where it leads. */
export interface Point {
  readonly id: string;
  readonly lat: number;
  readonly lng: number;
  readonly exact: boolean;
  readonly label: string;
  readonly title: string;
  readonly href: string;
}

/** What a list screen needs of its area, with the API's option lists already read. */
export interface AreaSetup {
  readonly fields: readonly Field[];
  /** The demo's quick chips: one value each, or none for "all". */
  readonly chips: readonly { name: string; value: string; label: string }[];
  readonly chipName: string;
  readonly sorts: readonly string[];
  readonly districts: readonly Choice[];
  readonly labels: ReadonlyMap<string, string>;
  /** One page of the list, each row already bound to its card and pin. */
  readonly load: (query: ListState['query']) => Promise<Loaded<Rows<Entry>>>;
  /** Cards side by side (photos) or one under the other (rows). */
  readonly grid: boolean;
  readonly failure: { message: string; unreachable: boolean } | null;
}

/** A row of a list as the screen needs it: a key, its card, its pin on the map. */
export interface Entry {
  readonly key: string;
  readonly card: (context: CardContext) => ReactNode;
  readonly point: Point | null;
}

/** Binds each row of an answer to its area's card and pin, so the screen never sees the row's type. */
function entries<Row extends { id?: string }>(
  answer: Loaded<Rows<Row>>,
  card: (row: Row, context: CardContext) => ReactNode,
  point: (row: Row) => Point | null,
): Loaded<Rows<Entry>> {
  if (!answer.ok) {
    return answer;
  }

  return {
    ok: true,
    value: {
      ...answer.value,
      // The API's ids are unique; the index only guards a row without one.
      rows: answer.value.rows.map((row, index) => ({
        key: row.id ?? String(index),
        card: (context: CardContext) => card(row, context),
        point: point(row),
      })),
    },
  };
}

type Named = Parameters<typeof nameOf>[0];

function choices(options: readonly Named[] | undefined, locale: Locale): Choice[] {
  return (options ?? []).map((option) => ({ value: option.value ?? option.id ?? '', label: nameOf(option, locale) }));
}

const numbers = (from: number, to: number): Choice[] =>
  Array.from({ length: to - from + 1 }, (_, index) => ({ value: String(from + index), label: `${from + index}+` }));

function pointOf(
  row: { id?: string; location?: { lat?: number; lng?: number; exact?: boolean } },
  area: Area,
  label: string,
  title: string,
): Point | null {
  const { lat, lng } = row.location ?? {};

  if (lat === undefined || lng === undefined || row.id === undefined) {
    return null;
  }

  return { id: row.id, lat, lng, exact: row.location?.exact === true, label, title, href: `/${area}/${row.id}` };
}

/**
 * Each area's filters, chips, sorts, loader and card. The lists of values (types, trades,
 * categories, districts) come from the API's options; a failure there leaves the list working
 * with fewer filters and says so.
 */
export async function areaSetup(area: Area, locale: Locale): Promise<AreaSetup> {
  switch (area) {
    case 'real-estate': {
      const options = await loadRealEstateOptions(locale);
      const value = options.ok ? options.value : {};
      const labels = labelsOf([...(value.purposes ?? []), ...(value.types ?? []), ...(value.finishings ?? [])], locale);

      return {
        fields: [
          { kind: 'select', name: 'purpose', label: 'realEstate.purpose', choices: choices(value.purposes, locale) },
          { kind: 'select', name: 'type', label: 'realEstate.type', choices: choices(value.types, locale) },
          { kind: 'select', name: 'district_id', label: 'browse.district', choices: choices(value.districts, locale) },
          { kind: 'number', name: 'price_min', label: 'browse.priceMin' },
          { kind: 'number', name: 'price_max', label: 'browse.priceMax' },
          { kind: 'number', name: 'area_min', label: 'realEstate.areaMin' },
          { kind: 'number', name: 'area_max', label: 'realEstate.areaMax' },
          { kind: 'select', name: 'bedrooms_min', label: 'realEstate.bedroomsMin', choices: numbers(1, 5) },
          {
            kind: 'select',
            name: 'finishing',
            label: 'realEstate.finishing',
            choices: choices(value.finishings, locale),
          },
          { kind: 'flag', name: 'furnished', label: 'realEstate.furnished' },
          { kind: 'flag', name: 'brokered', label: 'realEstate.brokeredOnly' },
        ],
        chipName: 'purpose',
        chips: choices(value.purposes, locale).map((choice) => ({ name: 'purpose', ...choice })),
        sorts: ['newest', 'price_asc', 'price_desc'],
        districts: choices(value.districts, locale),
        labels,
        load: async (query) =>
          entries(
            await loadProperties(query as Parameters<typeof loadProperties>[0]),
            (item, context) => <PropertyCard item={item} context={context} />,
            (item) => pointOf(item, 'real-estate', shortPrice(item.price, locale), item.title ?? ''),
          ),
        grid: true,
        failure: options.ok ? null : options.failure,
      };
    }
    case 'services': {
      const options = await loadServicesOptions(locale);
      const value = options.ok ? options.value : {};
      const trades = (value.trades ?? []).map((trade) => ({ value: trade.id ?? '', label: nameOf(trade, locale) }));

      return {
        fields: [
          { kind: 'select', name: 'trade_id', label: 'services.trade', choices: trades },
          { kind: 'select', name: 'district_id', label: 'browse.district', choices: choices(value.districts, locale) },
          {
            kind: 'select',
            name: 'badge',
            label: 'services.badge',
            choices: (['verified', 'quick_reply', 'many_jobs', 'top_rated'] as const).map((badge) => ({
              value: badge,
              label: createTranslator(locale)(`services.badges.${badge}`),
            })),
          },
          { kind: 'flag', name: 'verified', label: 'services.verifiedOnly' },
        ],
        chipName: 'trade_id',
        chips: trades.map((trade) => ({ name: 'trade_id', ...trade })),
        sorts: ['rating', 'jobs_done', 'newest'],
        districts: choices(value.districts, locale),
        labels: new Map(),
        load: async (query) =>
          entries(
            await loadProviders(query as Parameters<typeof loadProviders>[0]),
            (item, context) => <ProviderCard item={item} context={context} />,
            (item) => pointOf(item, 'services', item.display_name ?? '', item.display_name ?? ''),
          ),
        grid: false,
        failure: options.ok ? null : options.failure,
      };
    }
    case 'places': {
      const options = await loadPlacesOptions(locale);
      const value = options.ok ? options.value : {};
      const categories = (value.categories ?? []).flatMap((parent) => [
        { value: parent.id ?? '', label: nameOf(parent, locale) },
        ...(parent.children ?? []).map((child) => ({ value: child.id ?? '', label: `— ${nameOf(child, locale)}` })),
      ]);

      return {
        fields: [
          { kind: 'select', name: 'category_id', label: 'places.category', choices: categories },
          { kind: 'select', name: 'district_id', label: 'browse.district', choices: choices(value.districts, locale) },
          { kind: 'flag', name: 'open_now', label: 'places.openNow' },
          { kind: 'flag', name: 'delivers', label: 'places.delivers' },
          { kind: 'flag', name: 'has_offers', label: 'places.hasOffers' },
        ],
        chipName: 'category_id',
        chips: (value.categories ?? []).map((parent) => ({
          name: 'category_id',
          value: parent.id ?? '',
          label: nameOf(parent, locale),
        })),
        sorts: ['newest', 'name'],
        districts: choices(value.districts, locale),
        labels: new Map(),
        load: async (query) =>
          entries(
            await loadPlaces(query as Parameters<typeof loadPlaces>[0]),
            (item, context) => <PlaceCard item={item} context={context} />,
            (item) => pointOf(item, 'places', item.name ?? '', item.name ?? ''),
          ),
        grid: false,
        failure: options.ok ? null : options.failure,
      };
    }
    case 'used': {
      const options = await loadMarketplaceOptions(locale);
      const value = options.ok ? options.value : {};

      return {
        fields: [
          { kind: 'select', name: 'category', label: 'used.category', choices: choices(value.categories, locale) },
          { kind: 'select', name: 'condition', label: 'used.condition', choices: choices(value.conditions, locale) },
          { kind: 'select', name: 'district_id', label: 'browse.district', choices: choices(value.districts, locale) },
          { kind: 'number', name: 'price_min', label: 'browse.priceMin' },
          { kind: 'number', name: 'price_max', label: 'browse.priceMax' },
          { kind: 'flag', name: 'negotiable', label: 'used.negotiable' },
        ],
        chipName: 'category',
        chips: choices(value.categories, locale).map((choice) => ({ name: 'category', ...choice })),
        sorts: ['newest', 'price_asc', 'price_desc'],
        districts: choices(value.districts, locale),
        labels: labelsOf([...(value.categories ?? []), ...(value.conditions ?? [])], locale),
        load: async (query) =>
          entries(
            await loadUsedItems(query as Parameters<typeof loadUsedItems>[0]),
            (item, context) => <UsedCard item={item} context={context} />,
            (item) => pointOf(item, 'used', shortPrice(item.price, locale), item.title ?? ''),
          ),
        grid: true,
        failure: options.ok ? null : options.failure,
      };
    }
  }
}

function shortPrice(price: { amount?: string; currency?: string } | undefined, locale: Locale): string {
  return price?.amount ? shortMoney({ amount: price.amount, currency: price.currency ?? 'EGP' }, locale) : '';
}
