import {
  type Contact,
  type FavoriteType,
  type ReportBody,
  type ShareData,
  type Suggestion,
  type ViewingBody,
  type VisitBody,
  dataOf,
} from '@awez/api';

import { browserApi } from '@/lib/browser-api';

import type { Area } from './areas';

/*
 * What the small buttons of a public page ask the API, through the proxy. This file (and the
 * typed client with it) is loaded when a button is first used, not with the page: a list or a
 * page of an item stays light until someone acts on it (DECISIONS, the JavaScript budget).
 */

// The generated paths name each id twice (the docs generator's doing): both are the same id.

export async function setFavorite(locale: string, type: FavoriteType, id: string, on: boolean): Promise<void> {
  const api = browserApi(() => locale);
  const call = { params: { path: { type, id } }, body: { type, id } };

  await (on ? api.PUT('/api/v1/favorites/{type}/{id}', call) : api.DELETE('/api/v1/favorites/{type}/{id}', call));
}

export async function shareOf(locale: string, area: Area, id: string): Promise<ShareData> {
  const api = browserApi(() => locale);

  switch (area) {
    case 'real-estate':
      return dataOf(
        await api.GET('/api/v1/properties/{property_id}/share', {
          params: { path: { property_id: id, property: id } },
        }),
      );
    case 'services':
      return dataOf(
        await api.GET('/api/v1/providers/{provider_id}/share', { params: { path: { provider_id: id, provider: id } } }),
      );
    case 'places':
      return dataOf(
        await api.GET('/api/v1/places/{place_id}/share', { params: { path: { place_id: id, place: id } } }),
      );
    case 'used':
      return dataOf(
        await api.GET('/api/v1/used-items/{usedItem_id}/share', {
          params: { path: { usedItem_id: id, usedItem: id } },
        }),
      );
  }
}

/** The advertiser's number. A place's is public and a brokered property has none: neither comes here. */
export async function revealContact(locale: string, area: Exclude<Area, 'places'>, id: string): Promise<Contact> {
  const api = browserApi(() => locale);

  switch (area) {
    case 'real-estate':
      return dataOf(await api.POST('/api/v1/properties/{property}/contact', { params: { path: { property: id } } }));
    case 'services':
      return dataOf(await api.POST('/api/v1/providers/{provider}/contact', { params: { path: { provider: id } } }));
    case 'used':
      return dataOf(await api.POST('/api/v1/used-items/{usedItem}/contact', { params: { path: { usedItem: id } } }));
  }
}

export async function sendReport(locale: string, body: ReportBody): Promise<void> {
  await browserApi(() => locale).POST('/api/v1/reports', { body });
}

export async function blockAccount(locale: string, userId: string): Promise<void> {
  await browserApi(() => locale).POST('/api/v1/blocks/{user_id}', {
    params: { path: { user_id: userId, user: userId } },
  });
}

/** A booking's id, to follow it from "my bookings". */
export interface BookingCreated {
  readonly id?: string;
}

export async function requestViewing(locale: string, propertyId: string, body: ViewingBody): Promise<BookingCreated> {
  return dataOf(
    await browserApi(() => locale).POST('/api/v1/properties/{property_id}/viewings', {
      params: { path: { property_id: propertyId, property: propertyId } },
      body,
    }),
  );
}

export async function bookVisit(locale: string, providerId: string, body: VisitBody): Promise<BookingCreated> {
  return dataOf(
    await browserApi(() => locale).POST('/api/v1/providers/{provider_id}/bookings', {
      params: { path: { provider_id: providerId, provider: providerId } },
      body,
    }),
  );
}

export async function suggest(locale: string, term: string, signal: AbortSignal): Promise<readonly Suggestion[]> {
  return dataOf(
    await browserApi(() => locale).GET('/api/v1/search/suggest', { params: { query: { q: term } }, signal }),
  );
}

export async function unblockAccount(locale: string, userId: string): Promise<void> {
  await browserApi(() => locale).DELETE('/api/v1/blocks/{user}', { params: { path: { user: userId } } });
}
