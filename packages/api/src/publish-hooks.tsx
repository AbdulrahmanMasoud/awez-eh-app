'use client';

import {
  type InfiniteData,
  type QueryClient,
  type UseInfiniteQueryResult,
  type UseMutationResult,
  type UseQueryResult,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { type ApiClient, dataOf } from './client';
import type { ApiError } from './error';
import { useApiClient } from './hooks';
import { queryKeys } from './keys';
import type {
  MarketplaceOptions,
  MyPlace,
  MyProperty,
  MyProvider,
  MyUsedItem,
  OpeningHours,
  PlaceBody,
  PlaceChange,
  PlaceClaim,
  PlaceItem,
  PlaceItemBody,
  PlaceItemChange,
  PlaceOffer,
  PlaceOfferBody,
  PlacePage,
  PlacesOptions,
  Property,
  PropertyBody,
  PropertyChange,
  ProviderBody,
  ProviderChange,
  RealEstateOptions,
  ServicesOptions,
  UsedItem,
  UsedItemBody,
  UsedItemChange,
} from './types';

/*
 * The publishing hooks (BUILD_PLAN W4): an owner's listings, their moves, the forms' options,
 * and the place's hours, items and offers. Every write marks what it made stale.
 */

// The generated paths name some ids twice (the docs generator's doing): both are the same id.

const OPTIONS_FRESH_FOR = 60 * 60 * 1000;

export function useRealEstateOptions(locale: string): UseQueryResult<RealEstateOptions, ApiError> {
  const client = useApiClient();

  return useQuery<RealEstateOptions, ApiError>({
    queryKey: [...queryKeys.options('real-estate'), locale],
    queryFn: async ({ signal }) => dataOf(await client.GET('/api/v1/real-estate/options', { signal })),
    staleTime: OPTIONS_FRESH_FOR,
  });
}

export function useMarketplaceOptions(locale: string): UseQueryResult<MarketplaceOptions, ApiError> {
  const client = useApiClient();

  return useQuery<MarketplaceOptions, ApiError>({
    queryKey: [...queryKeys.options('marketplace'), locale],
    queryFn: async ({ signal }) => dataOf(await client.GET('/api/v1/marketplace/options', { signal })),
    staleTime: OPTIONS_FRESH_FOR,
  });
}

export function useServicesOptions(locale: string): UseQueryResult<ServicesOptions, ApiError> {
  const client = useApiClient();

  return useQuery<ServicesOptions, ApiError>({
    queryKey: [...queryKeys.options('services'), locale],
    queryFn: async ({ signal }) => dataOf(await client.GET('/api/v1/services/options', { signal })),
    staleTime: OPTIONS_FRESH_FOR,
  });
}

export function usePlacesOptions(locale: string): UseQueryResult<PlacesOptions, ApiError> {
  const client = useApiClient();

  return useQuery<PlacesOptions, ApiError>({
    queryKey: [...queryKeys.options('places'), locale],
    queryFn: async ({ signal }) => dataOf(await client.GET('/api/v1/places/options', { signal })),
    staleTime: OPTIONS_FRESH_FOR,
  });
}

/** The owner's lists: three kinds of listings, and the claims of places. */
export type ListingKind = 'properties' | 'used-items' | 'places';

export interface MyRows {
  readonly properties: MyProperty;
  readonly 'used-items': MyUsedItem;
  readonly places: MyPlace;
  readonly 'place-claims': PlaceClaim;
}

/** One page of a list: its rows and the cursor of the next, null at the end. */
export interface Page<Row> {
  readonly rows: readonly Row[];
  readonly next: string | null;
}

function pageOf<Row>(result: { data?: { data?: Row[]; meta?: { next_cursor?: string | null } } }): Page<Row> {
  return { rows: dataOf(result), next: result.data?.meta?.next_cursor ?? null };
}

async function myPage<Kind extends keyof MyRows>(
  client: ApiClient,
  kind: Kind,
  cursor: string | undefined,
  signal: AbortSignal,
): Promise<Page<MyRows[Kind]>> {
  const init = { params: { query: cursor === undefined ? {} : { cursor } }, signal };

  switch (kind) {
    case 'properties':
      return pageOf(await client.GET('/api/v1/me/properties', init)) as Page<MyRows[Kind]>;
    case 'used-items':
      return pageOf(await client.GET('/api/v1/me/used-items', init)) as Page<MyRows[Kind]>;
    case 'places':
      return pageOf(await client.GET('/api/v1/me/places', init)) as Page<MyRows[Kind]>;
    default:
      return pageOf(await client.GET('/api/v1/me/place-claims', init)) as Page<MyRows[Kind]>;
  }
}

export function useMyListings<Kind extends keyof MyRows>(
  kind: Kind,
): UseInfiniteQueryResult<InfiniteData<Page<MyRows[Kind]>, string | undefined>, ApiError> {
  const client = useApiClient();

  return useInfiniteQuery({
    queryKey: queryKeys.myListings(kind),
    queryFn: ({ pageParam, signal }) => myPage(client, kind, pageParam, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next ?? undefined,
  });
}

/** What an owner's listing is, opened for editing: the page the API gives its owner in any status. */
export interface MyListing {
  readonly properties: Property;
  readonly 'used-items': UsedItem;
  readonly places: PlacePage;
}

export function useMyListing<Kind extends ListingKind>(
  kind: Kind,
  id: string,
): UseQueryResult<MyListing[Kind], ApiError> {
  const client = useApiClient();

  return useQuery<MyListing[Kind], ApiError>({
    queryKey: queryKeys.myListing(kind, id),
    queryFn: async ({ signal }) => {
      switch (kind) {
        case 'properties':
          return dataOf(
            await client.GET('/api/v1/properties/{id}', { params: { path: { id, property: id } }, signal }),
          ) as MyListing[Kind];
        case 'used-items':
          return dataOf(
            await client.GET('/api/v1/used-items/{usedItem_id}', {
              params: { path: { usedItem_id: id, usedItem: id } },
              signal,
            }),
          ) as MyListing[Kind];
        default:
          return dataOf(
            await client.GET('/api/v1/places/{id}', { params: { path: { id, place: id } }, signal }),
          ) as MyListing[Kind];
      }
    },
  });
}

function listingChanged(queryClient: QueryClient, kind: ListingKind, id?: string): void {
  void queryClient.invalidateQueries({ queryKey: queryKeys.myListings(kind) });

  if (id !== undefined) {
    void queryClient.invalidateQueries({ queryKey: queryKeys.myListing(kind, id) });
  }
}

/** A new listing (no `id`) is created; an existing one changes only the fields sent. */
export interface Save<Body, Change> {
  readonly id?: string;
  readonly body: Body | Change;
}

/** What the API answers to a save: at least the listing's id and where it stands. */
export interface Saved {
  readonly id?: string;
  readonly status?: string;
}

function useSave<Body, Change>(
  kind: ListingKind,
  create: (client: ApiClient, body: Body) => Promise<Saved>,
  change: (client: ApiClient, id: string, body: Change) => Promise<Saved>,
): UseMutationResult<Saved, ApiError, Save<Body, Change>> {
  const client = useApiClient();
  const queryClient = useQueryClient();

  return useMutation<Saved, ApiError, Save<Body, Change>>({
    mutationFn: ({ id, body }) =>
      id === undefined ? create(client, body as Body) : change(client, id, body as Change),
    onSuccess: (saved, { id }) => listingChanged(queryClient, kind, id ?? saved.id),
  });
}

export function useSaveProperty(): UseMutationResult<Saved, ApiError, Save<PropertyBody, PropertyChange>> {
  return useSave<PropertyBody, PropertyChange>(
    'properties',
    async (client, body) => dataOf(await client.POST('/api/v1/properties', { body })),
    async (client, id, body) =>
      dataOf(await client.PATCH('/api/v1/properties/{id}', { params: { path: { id, property: id } }, body })),
  );
}

export function useSaveUsedItem(): UseMutationResult<Saved, ApiError, Save<UsedItemBody, UsedItemChange>> {
  return useSave<UsedItemBody, UsedItemChange>(
    'used-items',
    async (client, body) => dataOf(await client.POST('/api/v1/used-items', { body })),
    async (client, id, body) =>
      dataOf(await client.PATCH('/api/v1/used-items/{usedItem}', { params: { path: { usedItem: id } }, body })),
  );
}

export function useSavePlace(): UseMutationResult<Saved, ApiError, Save<PlaceBody, PlaceChange>> {
  return useSave<PlaceBody, PlaceChange>(
    'places',
    async (client, body) => dataOf(await client.POST('/api/v1/places', { body })),
    async (client, id, body) =>
      dataOf(await client.PATCH('/api/v1/places/{id}', { params: { path: { id, place: id } }, body })),
  );
}

/** The moves of `allowed_actions`, as the API names them. */
export type ListingAction = 'submit' | 'pause' | 'resume' | 'mark_sold' | 'mark_rented' | 'archive';

export const listingActions: readonly ListingAction[] = [
  'submit',
  'pause',
  'resume',
  'mark_sold',
  'mark_rented',
  'archive',
];

async function move(client: ApiClient, kind: ListingKind, id: string, action: ListingAction): Promise<void> {
  if (kind === 'properties') {
    const init = { params: { path: { property: id } } };

    switch (action) {
      case 'submit':
        await client.POST('/api/v1/properties/{property}/submit', init);
        return;
      case 'pause':
        await client.POST('/api/v1/properties/{property}/pause', init);
        return;
      case 'resume':
        await client.POST('/api/v1/properties/{property}/resume', init);
        return;
      case 'mark_sold':
        await client.POST('/api/v1/properties/{property}/sold', init);
        return;
      case 'mark_rented':
        await client.POST('/api/v1/properties/{property}/rented', init);
        return;
      default:
        await client.POST('/api/v1/properties/{property}/archive', init);
        return;
    }
  }

  if (kind === 'used-items') {
    const init = { params: { path: { usedItem: id } } };

    switch (action) {
      case 'submit':
        await client.POST('/api/v1/used-items/{usedItem}/submit', init);
        return;
      case 'pause':
        await client.POST('/api/v1/used-items/{usedItem}/pause', init);
        return;
      case 'resume':
        await client.POST('/api/v1/used-items/{usedItem}/resume', init);
        return;
      case 'mark_sold':
        await client.POST('/api/v1/used-items/{usedItem}/sold', init);
        return;
      default:
        await client.POST('/api/v1/used-items/{usedItem}/archive', init);
        return;
    }
  }

  const init = { params: { path: { place: id } } };

  switch (action) {
    case 'submit':
      await client.POST('/api/v1/places/{place}/submit', init);
      return;
    case 'pause':
      await client.POST('/api/v1/places/{place}/pause', init);
      return;
    case 'resume':
      await client.POST('/api/v1/places/{place}/resume', init);
      return;
    default:
      await client.POST('/api/v1/places/{place}/archive', init);
      return;
  }
}

/**
 * One move of a listing. Whatever the answer, the list is read again: a refused move
 * (`action_not_allowed`) means the listing changed meanwhile.
 */
export function useListingAction(
  kind: ListingKind,
): UseMutationResult<void, ApiError, { id: string; action: ListingAction }> {
  const client = useApiClient();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, action }: { id: string; action: ListingAction }) => move(client, kind, id, action),
    onSettled: (_result, _error, { id }) => listingChanged(queryClient, kind, id),
  });
}

/** The account's craftsman profile; `null` when it has none yet. */
export function useMyProvider(): UseQueryResult<MyProvider | null, ApiError> {
  const client = useApiClient();

  return useQuery<MyProvider | null, ApiError>({
    queryKey: queryKeys.myProvider(),
    queryFn: async ({ signal }) => {
      try {
        return dataOf(await client.GET('/api/v1/me/provider', { signal }));
      } catch (error) {
        if ((error as ApiError).isNotFound) {
          return null;
        }

        throw error;
      }
    },
  });
}

function useProviderMutation<Variables>(
  run: (client: ApiClient, variables: Variables) => Promise<unknown>,
): UseMutationResult<unknown, ApiError, Variables> {
  const client = useApiClient();
  const queryClient = useQueryClient();

  return useMutation<unknown, ApiError, Variables>({
    mutationFn: (variables) => run(client, variables),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: queryKeys.myProvider() }),
  });
}

/** Becomes a craftsman (`create`), or changes only the fields sent. */
export function useSaveProvider(): UseMutationResult<
  unknown,
  ApiError,
  { create: true; body: ProviderBody } | { create: false; body: ProviderChange }
> {
  return useProviderMutation(
    async (client, variables: { create: true; body: ProviderBody } | { create: false; body: ProviderChange }) =>
      variables.create
        ? dataOf(await client.POST('/api/v1/me/provider', { body: variables.body }))
        : dataOf(await client.PATCH('/api/v1/me/provider', { body: variables.body })),
  );
}

export type ProviderAction = 'submit' | 'pause' | 'resume' | 'archive';

export function useProviderAction(): UseMutationResult<unknown, ApiError, ProviderAction> {
  return useProviderMutation(async (client, action: ProviderAction) => {
    switch (action) {
      case 'submit':
        return client.POST('/api/v1/me/provider/submit');
      case 'pause':
        return client.POST('/api/v1/me/provider/pause');
      case 'resume':
        return client.POST('/api/v1/me/provider/resume');
      default:
        return client.POST('/api/v1/me/provider/archive');
    }
  });
}

export interface VerificationFiles {
  readonly id_front: Blob;
  readonly id_back: Blob;
  readonly holding_id: Blob | null;
}

/** The ID photos go as they are, in one multipart form: they are not uploads ahead of it. */
export function useRequestVerification(): UseMutationResult<unknown, ApiError, VerificationFiles> {
  return useProviderMutation(async (client, files: VerificationFiles) =>
    client.POST('/api/v1/me/provider/verification', {
      // The OpenAPI file names a binary part as a string; the serializer sends the files themselves.
      body: { id_front: '', id_back: '' },
      bodySerializer: () => {
        const form = new FormData();

        form.append('id_front', files.id_front);
        form.append('id_back', files.id_back);

        if (files.holding_id !== null) {
          form.append('holding_id', files.holding_id);
        }

        return form;
      },
    }),
  );
}

export interface ClaimRequest {
  readonly placeId: string;
  readonly note: string;
  readonly proof: readonly Blob[];
}

export function useClaimPlace(): UseMutationResult<PlaceClaim, ApiError, ClaimRequest> {
  const client = useApiClient();
  const queryClient = useQueryClient();

  return useMutation<PlaceClaim, ApiError, ClaimRequest>({
    mutationFn: async ({ placeId, note, proof }) =>
      dataOf(
        await client.POST('/api/v1/places/{place}/claim', {
          params: { path: { place: placeId } },
          body: { note, proof: [] },
          bodySerializer: () => {
            const form = new FormData();

            form.append('note', note);
            proof.forEach((file) => form.append('proof[]', file));

            return form;
          },
        }),
      ),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: queryKeys.myListings('place-claims') }),
  });
}

/** Hours, items and offers are never reviewed: a published place stays public. */
export function useSetPlaceHours(placeId: string): UseMutationResult<unknown, ApiError, OpeningHours> {
  const client = useApiClient();
  const queryClient = useQueryClient();

  return useMutation<unknown, ApiError, OpeningHours>({
    mutationFn: async (body) =>
      dataOf(await client.PUT('/api/v1/places/{place}/hours', { params: { path: { place: placeId } }, body })),
    onSuccess: () => listingChanged(queryClient, 'places', placeId),
  });
}

export function usePlaceItems(placeId: string): UseQueryResult<PlaceItem[], ApiError> {
  const client = useApiClient();

  return useQuery<PlaceItem[], ApiError>({
    queryKey: queryKeys.placeItems(placeId),
    queryFn: async ({ signal }) =>
      dataOf(
        await client.GET('/api/v1/places/{place_id}/items', {
          params: { path: { place_id: placeId, place: placeId } },
          signal,
        }),
      ),
  });
}

function usePlaceItemMutation<Variables>(
  placeId: string,
  run: (client: ApiClient, variables: Variables) => Promise<unknown>,
): UseMutationResult<unknown, ApiError, Variables> {
  const client = useApiClient();
  const queryClient = useQueryClient();

  return useMutation<unknown, ApiError, Variables>({
    mutationFn: (variables) => run(client, variables),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: queryKeys.placeItems(placeId) }),
  });
}

export function useAddPlaceItem(placeId: string): UseMutationResult<unknown, ApiError, PlaceItemBody> {
  return usePlaceItemMutation(placeId, async (client, body: PlaceItemBody) =>
    dataOf(
      await client.POST('/api/v1/places/{place_id}/items', {
        params: { path: { place_id: placeId, place: placeId } },
        body,
      }),
    ),
  );
}

export function useUpdatePlaceItem(
  placeId: string,
): UseMutationResult<unknown, ApiError, { id: string; body: PlaceItemChange }> {
  return usePlaceItemMutation(placeId, async (client, { id, body }: { id: string; body: PlaceItemChange }) =>
    dataOf(
      await client.PATCH('/api/v1/places/{place_id}/items/{placeItem}', {
        params: { path: { place_id: placeId, placeItem: id, place: placeId } },
        body,
      }),
    ),
  );
}

export function useDeletePlaceItem(placeId: string): UseMutationResult<unknown, ApiError, string> {
  return usePlaceItemMutation(placeId, async (client, id: string) =>
    client.DELETE('/api/v1/places/{place_id}/items/{placeItem}', {
      params: { path: { place_id: placeId, placeItem: id, place: placeId } },
    }),
  );
}

/** The owner gets every offer of the place: running, still to start and ended. */
export function usePlaceOffers(placeId: string): UseQueryResult<PlaceOffer[], ApiError> {
  const client = useApiClient();

  return useQuery<PlaceOffer[], ApiError>({
    queryKey: queryKeys.placeOffers(placeId),
    queryFn: async ({ signal }) =>
      dataOf(
        await client.GET('/api/v1/places/{place_id}/offers', {
          params: { path: { place_id: placeId, place: placeId } },
          signal,
        }),
      ),
  });
}

function usePlaceOfferMutation<Variables>(
  placeId: string,
  run: (client: ApiClient, variables: Variables) => Promise<unknown>,
): UseMutationResult<unknown, ApiError, Variables> {
  const client = useApiClient();
  const queryClient = useQueryClient();

  return useMutation<unknown, ApiError, Variables>({
    mutationFn: (variables) => run(client, variables),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: queryKeys.placeOffers(placeId) }),
  });
}

export function useAddPlaceOffer(placeId: string): UseMutationResult<unknown, ApiError, PlaceOfferBody> {
  return usePlaceOfferMutation(placeId, async (client, body: PlaceOfferBody) =>
    dataOf(
      await client.POST('/api/v1/places/{place_id}/offers', {
        params: { path: { place_id: placeId, place: placeId } },
        body,
      }),
    ),
  );
}

export function useDeletePlaceOffer(placeId: string): UseMutationResult<unknown, ApiError, string> {
  return usePlaceOfferMutation(placeId, async (client, id: string) =>
    client.DELETE('/api/v1/places/{place_id}/offers/{placeOffer}', {
      params: { path: { place_id: placeId, placeOffer: id, place: placeId } },
    }),
  );
}

/** A fresh upload the resident took back before saving: the photo and its files go. */
export function useDeleteUpload(): UseMutationResult<unknown, ApiError, string> {
  const client = useApiClient();

  return useMutation<unknown, ApiError, string>({
    mutationFn: async (id) => client.DELETE('/api/v1/uploads/{id}', { params: { path: { id, upload: id } } }),
  });
}
