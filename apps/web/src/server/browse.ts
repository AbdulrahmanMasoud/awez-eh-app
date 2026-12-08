import {
  type ApiClient,
  type Block,
  type Favorite,
  type FavoriteType,
  type MarketplaceOptions,
  type Place,
  type PlacePage,
  type PlaceQuery,
  type PlacesOptions,
  type Property,
  type PropertyQuery,
  type Provider,
  type ProviderQuery,
  type RealEstateOptions,
  type Review,
  type SearchResults,
  type ServicesOptions,
  type UsedItem,
  type UsedItemQuery,
  bodyOf,
  dataOf,
  isApiError,
} from '@awez/api';
import type { Locale } from '@awez/i18n';
import { notFound } from 'next/navigation';
import { cache } from 'react';

import { serverApi } from './api';
import { currentLocale } from './locale';
import { sessionToken } from './session';

/** A failed call as a screen draws it: the API's message, and whether anything answered. */
export interface Failure {
  readonly message: string;
  readonly unreachable: boolean;
}

/** What a page asked the API: the answer, or the failure to draw with a retry. Never an exception. */
export type Loaded<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly failure: Failure };

/** One page of a list: its rows, the cursor of the next page, the API's note on the search words. */
export interface Rows<Row> {
  readonly rows: readonly Row[];
  readonly next: string | null;
  readonly hint: string | null;
}

/**
 * Who is looking: their language, whether they are signed in, and the API as them. With a
 * token the API marks favorites, hides blocked accounts and shows a resident their own listing.
 */
export const viewer = cache(async (): Promise<{ locale: Locale; signedIn: boolean; api: ApiClient }> => {
  const [locale, token] = await Promise.all([currentLocale(), sessionToken()]);

  return { locale, signedIn: token !== null, api: serverApi({ token, locale }) };
});

/** The option lists are the same for everyone and the API caches them: so does the site, briefly. */
const OPTIONS_SECONDS = 300;

async function loaded<T>(call: () => Promise<T>): Promise<Loaded<T>> {
  try {
    return { ok: true, value: await call() };
  } catch (error) {
    if (isApiError(error)) {
      return { ok: false, failure: { message: error.message, unreachable: error.isNetwork } };
    }

    throw error;
  }
}

/** A page's item: the API's 404 (gone, hidden, or blocked either way) is the site's 404. */
async function found<T>(call: () => Promise<T>): Promise<Loaded<T>> {
  try {
    return { ok: true, value: await call() };
  } catch (error) {
    if (isApiError(error)) {
      // A malformed id is a 422 at some endpoints and a 404 at others: neither is a page.
      if (error.isNotFound || error.isValidation) {
        notFound();
      }

      return { ok: false, failure: { message: error.message, unreachable: error.isNetwork } };
    }

    throw error;
  }
}

function rowsOf<Row>(body: {
  data?: Row[];
  meta?: { next_cursor?: string | null; search?: { hint?: string | null } };
}): Rows<Row> {
  return { rows: body.data ?? [], next: body.meta?.next_cursor ?? null, hint: body.meta?.search?.hint ?? null };
}

export async function loadProperties(query: PropertyQuery): Promise<Loaded<Rows<Property>>> {
  const { api } = await viewer();

  return loaded(async () => rowsOf(bodyOf(await api.GET('/api/v1/properties', { params: { query } }))));
}

export async function loadProviders(query: ProviderQuery): Promise<Loaded<Rows<Provider>>> {
  const { api } = await viewer();

  return loaded(async () => rowsOf(bodyOf(await api.GET('/api/v1/providers', { params: { query } }))));
}

export async function loadPlaces(query: PlaceQuery): Promise<Loaded<Rows<Place>>> {
  const { api } = await viewer();

  return loaded(async () => rowsOf(bodyOf(await api.GET('/api/v1/places', { params: { query } }))));
}

export async function loadUsedItems(query: UsedItemQuery): Promise<Loaded<Rows<UsedItem>>> {
  const { api } = await viewer();

  return loaded(async () => rowsOf(bodyOf(await api.GET('/api/v1/used-items', { params: { query } }))));
}

// The generated paths name each id twice (the docs generator's doing): both are the same id.
export const loadProperty = cache(async (id: string): Promise<Loaded<Property>> => {
  const { api } = await viewer();

  return found(async () =>
    dataOf(await api.GET('/api/v1/properties/{id}', { params: { path: { id, property: id } } })),
  );
});

export const loadProvider = cache(async (id: string): Promise<Loaded<Provider>> => {
  const { api } = await viewer();

  return found(async () => dataOf(await api.GET('/api/v1/providers/{id}', { params: { path: { id, provider: id } } })));
});

export const loadPlace = cache(async (id: string): Promise<Loaded<PlacePage>> => {
  const { api } = await viewer();

  return found(async () => dataOf(await api.GET('/api/v1/places/{id}', { params: { path: { id, place: id } } })));
});

export const loadUsedItem = cache(async (id: string): Promise<Loaded<UsedItem>> => {
  const { api } = await viewer();

  return found(async () =>
    dataOf(await api.GET('/api/v1/used-items/{usedItem_id}', { params: { path: { usedItem_id: id, usedItem: id } } })),
  );
});

/** The first page of a craftsman's reviews. A failure here does not fail his page: it shows none. */
export async function loadReviews(providerId: string): Promise<readonly Review[]> {
  const { api } = await viewer();
  const answer = await loaded(async () =>
    dataOf(
      await api.GET('/api/v1/providers/{provider_id}/reviews', {
        params: { path: { provider_id: providerId, provider: providerId } },
      }),
    ),
  );

  return answer.ok ? answer.value : [];
}

export const loadSearch = cache(async (term: string): Promise<Loaded<SearchResults>> => {
  const { api } = await viewer();

  return loaded(
    // One of the two documented shapes; see `SearchResults`.
    async () =>
      (bodyOf(await api.GET('/api/v1/search', { params: { query: { q: term } } })).data ?? {}) as SearchResults,
  );
});

function options(locale: Locale): ApiClient {
  return serverApi({ locale, revalidate: OPTIONS_SECONDS });
}

export const loadRealEstateOptions = cache(async (locale: Locale): Promise<Loaded<RealEstateOptions>> =>
  loaded(async () => dataOf(await options(locale).GET('/api/v1/real-estate/options'))),
);

export const loadServicesOptions = cache(async (locale: Locale): Promise<Loaded<ServicesOptions>> =>
  loaded(async () => dataOf(await options(locale).GET('/api/v1/services/options'))),
);

export const loadPlacesOptions = cache(async (locale: Locale): Promise<Loaded<PlacesOptions>> =>
  loaded(async () => dataOf(await options(locale).GET('/api/v1/places/options'))),
);

export const loadMarketplaceOptions = cache(async (locale: Locale): Promise<Loaded<MarketplaceOptions>> =>
  loaded(async () => dataOf(await options(locale).GET('/api/v1/marketplace/options'))),
);

/** The resident's saved items, newest first; one kind when asked. Personal: never cached. */
export async function loadFavorites(type: FavoriteType | undefined): Promise<Loaded<readonly Favorite[]>> {
  const { api } = await viewer();

  return loaded(async () =>
    dataOf(await api.GET('/api/v1/me/favorites', { params: { query: type === undefined ? {} : { type } } })),
  );
}

/** The accounts the resident blocked. */
export async function loadBlocks(): Promise<Loaded<readonly Block[]>> {
  const { api } = await viewer();

  return loaded(async () => dataOf(await api.GET('/api/v1/me/blocks')));
}
