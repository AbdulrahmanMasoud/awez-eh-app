import type { PlaceQuery, PropertyQuery, ProviderQuery, UsedItemQuery } from '@awez/api';
import { roundCoordinate } from '@awez/logic';

import type { Area } from './areas';

/** A page's search parameters as Next.js hands them over. */
export type SearchParams = Readonly<Record<string, string | string[] | undefined>>;

/**
 * What each list takes from its address. `text` goes to the API as it is, `lists` as a list of
 * one (the API takes several, the screen offers one), `flags` as `true`. Nothing is checked
 * against the API's own lists here: a value it refuses comes back as its 422 message, shown as
 * it is (CLAUDE.md rule 1).
 */
const specs = {
  'real-estate': {
    text: ['purpose', 'price_min', 'price_max', 'finishing'],
    numbers: ['area_min', 'area_max', 'bedrooms_min'],
    lists: ['type', 'district_id'],
    flags: ['furnished', 'brokered'],
  },
  services: { text: ['district_id', 'badge'], numbers: [], lists: ['trade_id'], flags: ['verified'] },
  places: {
    text: ['category_id', 'district_id'],
    numbers: [],
    lists: [],
    flags: ['open_now', 'delivers', 'has_offers'],
  },
  used: {
    text: ['condition', 'price_min', 'price_max', 'district_id'],
    numbers: [],
    lists: ['category'],
    flags: ['negotiable'],
  },
} as const satisfies Record<Area, Record<'text' | 'numbers' | 'lists' | 'flags', readonly string[]>>;

interface Queries {
  'real-estate': PropertyQuery;
  services: ProviderQuery;
  places: PlaceQuery;
  used: UsedItemQuery;
}

export interface ListState<A extends Area = Area> {
  /** What the address says, one value a name: the form's values, and what links are built from. */
  readonly values: Readonly<Record<string, string>>;
  /** The same as the API takes it. */
  readonly query: Queries[A];
  readonly view: 'list' | 'map';
  /** Whether a position orders the list ("near me"). */
  readonly near: boolean;
  /** Whether anything narrows the list, so "clear" has something to clear. */
  readonly filtered: boolean;
}

const MAX_TEXT = 100;

function first(params: SearchParams, name: string): string | undefined {
  const value = params[name];
  const text = (Array.isArray(value) ? value[0] : value)?.trim().slice(0, MAX_TEXT);

  return text === undefined || text === '' ? undefined : text;
}

function coordinate(params: SearchParams, name: 'lat' | 'lng', limit: number): number | undefined {
  const text = first(params, name);
  const value = text === undefined ? Number.NaN : Number(text);

  return Number.isFinite(value) && Math.abs(value) <= limit ? roundCoordinate(value) : undefined;
}

/** Reads a list's address: its filters, its order, its page, list or map, near me or not. */
export function listState<A extends Area>(area: A, params: SearchParams): ListState<A> {
  const spec = specs[area];
  const values: Record<string, string> = {};
  const query: Record<string, unknown> = {};

  for (const name of [...spec.text, 'q', 'sort', 'cursor']) {
    const value = first(params, name);

    if (value !== undefined) {
      values[name] = value;
      query[name] = value;
    }
  }

  for (const name of spec.numbers) {
    const value = first(params, name);

    if (value !== undefined && /^\d{1,7}$/.test(value)) {
      values[name] = value;
      query[name] = Number(value);
    }
  }

  for (const name of spec.lists) {
    const value = first(params, name);

    if (value !== undefined) {
      values[name] = value;
      query[name] = [value];
    }
  }

  for (const name of spec.flags) {
    if (['true', '1', 'on'].includes(first(params, name) ?? '')) {
      values[name] = 'true';
      query[name] = 'true';
    }
  }

  const lat = coordinate(params, 'lat', 90);
  const lng = coordinate(params, 'lng', 180);
  const near = lat !== undefined && lng !== undefined;

  if (near) {
    values.lat = String(lat);
    values.lng = String(lng);
    query.lat = lat;
    query.lng = lng;
  } else if (values.sort === 'nearest') {
    // "Nearest" means nothing without a position: the API would refuse it.
    delete values.sort;
    delete query.sort;
  }

  const view = first(params, 'view') === 'map' ? 'map' : 'list';

  if (view === 'map') {
    values.view = 'map';
  }

  const narrowing = Object.keys(values).filter((name) => !['sort', 'cursor', 'view', 'lat', 'lng'].includes(name));

  // The names were read from this area's own spec: the cast says so to the compiler.
  return { values, query: query as Queries[A], view, near, filtered: narrowing.length > 0 };
}

/**
 * The address of the same list with some values changed (`undefined` removes one). Any change
 * starts again from the first page: a cursor belongs to the filters it was given for.
 */
export function listHref(
  path: string,
  values: Readonly<Record<string, string>>,
  changes: Readonly<Record<string, string | undefined>> = {},
): string {
  const next: Record<string, string | undefined> = { ...values, cursor: undefined, ...changes };
  const params = new URLSearchParams();

  for (const [name, value] of Object.entries(next)) {
    if (value !== undefined && value !== '') {
      params.set(name, value);
    }
  }

  const query = params.toString();

  return query === '' ? path : `${path}?${query}`;
}
