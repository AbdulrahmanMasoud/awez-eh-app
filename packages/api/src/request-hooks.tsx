'use client';

import {
  type InfiniteData,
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
  MatchedRequest,
  MyRequest,
  OpenRequest,
  OpenRequestQuery,
  RepliedRequest,
  ReplyBody,
  ReplyChange,
  RequestBody,
  RequestReply,
  ServiceRequest,
} from './types';

/*
 * The requests hooks (BUILD_PLAN W5): the four lists, a request's page, writing and closing a
 * request, and a reply and its edit. Every write marks the requests' cache stale.
 */

/** The lists of requests, as the screens name them. */
export interface RequestRows {
  /** The open feed of used items and "other" anyone signed in may answer. */
  readonly open: OpenRequest;
  /** The requests the API matched to this account (a craftsman's trade, a place's category). */
  readonly 'for-me': MatchedRequest;
  /** The account's own requests. */
  readonly mine: MyRequest;
  /** The requests the account replied to. */
  readonly replied: RepliedRequest;
}

export type RequestListKind = keyof RequestRows;

/** One page of a list of requests; the open feed may say why a search found nothing (`hint`). */
export interface RequestPage<Row> {
  readonly rows: readonly Row[];
  readonly next: string | null;
  readonly hint: string | null;
}

/** The open feed's filters; the other lists take none. A filter left out is not sent. */
export interface OpenRequestFilters {
  readonly area?: NonNullable<OpenRequestQuery['area']> | undefined;
  readonly district_id?: string | undefined;
  readonly q?: string | undefined;
}

interface Answer<Row> {
  data?: { data?: Row[]; meta?: { next_cursor?: string | null; search?: { hint?: string | null } | null } };
}

function pageOf<Row>(result: Answer<Row>): RequestPage<Row> {
  const meta = result.data?.meta;

  return { rows: dataOf(result), next: meta?.next_cursor ?? null, hint: meta?.search?.hint ?? null };
}

/** Leaves out the filters that are empty, so an address and the cache key stay short. */
function filled(filters: OpenRequestFilters): Record<string, string> {
  return Object.fromEntries(
    Object.entries(filters).filter(
      (entry): entry is [string, string] => typeof entry[1] === 'string' && entry[1] !== '',
    ),
  );
}

async function requestPage<Kind extends RequestListKind>(
  client: ApiClient,
  kind: Kind,
  filters: OpenRequestFilters,
  cursor: string | undefined,
  signal: AbortSignal,
): Promise<RequestPage<RequestRows[Kind]>> {
  const after = cursor === undefined ? {} : { cursor };

  switch (kind) {
    case 'open':
      return pageOf(
        await client.GET('/api/v1/requests/open', { params: { query: { ...filled(filters), ...after } }, signal }),
      ) as RequestPage<RequestRows[Kind]>;
    case 'for-me':
      return pageOf(await client.GET('/api/v1/requests/for-me', { params: { query: after }, signal })) as RequestPage<
        RequestRows[Kind]
      >;
    case 'mine':
      return pageOf(await client.GET('/api/v1/me/requests', { params: { query: after }, signal })) as RequestPage<
        RequestRows[Kind]
      >;
    default:
      return pageOf(
        await client.GET('/api/v1/me/request-replies', { params: { query: after }, signal }),
      ) as RequestPage<RequestRows[Kind]>;
  }
}

export function useRequestList<Kind extends RequestListKind>(
  kind: Kind,
  filters: OpenRequestFilters = {},
): UseInfiniteQueryResult<InfiniteData<RequestPage<RequestRows[Kind]>, string | undefined>, ApiError> {
  const client = useApiClient();
  const asked = kind === 'open' ? filled(filters) : {};

  return useInfiniteQuery({
    queryKey: queryKeys.requestList(kind, asked),
    queryFn: ({ pageParam, signal }) => requestPage(client, kind, asked, pageParam, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next ?? undefined,
  });
}

// The generated path of a request's page names its id twice (the docs generator's doing).
export function useServiceRequest(id: string): UseQueryResult<ServiceRequest, ApiError> {
  const client = useApiClient();

  return useQuery<ServiceRequest, ApiError>({
    queryKey: queryKeys.request(id),
    queryFn: async ({ signal }) =>
      dataOf(
        await client.GET('/api/v1/requests/{serviceRequest_id}', {
          params: { path: { serviceRequest_id: id, serviceRequest: id } },
          signal,
        }),
      ),
  });
}

/** What the API answers to a new request: at least its id. */
export interface CreatedRequest {
  readonly id?: string;
}

function useRequestsChanged(): () => Promise<void> {
  const queryClient = useQueryClient();

  return () => queryClient.invalidateQueries({ queryKey: queryKeys.requests() });
}

export function useCreateRequest(): UseMutationResult<CreatedRequest, ApiError, RequestBody> {
  const client = useApiClient();
  const changed = useRequestsChanged();

  return useMutation<CreatedRequest, ApiError, RequestBody>({
    mutationFn: async (body) => dataOf(await client.POST('/api/v1/requests', { body })),
    onSuccess: () => changed(),
  });
}

export function useCloseRequest(id: string): UseMutationResult<unknown, ApiError, void> {
  const client = useApiClient();
  const changed = useRequestsChanged();

  return useMutation({
    mutationFn: async (): Promise<unknown> =>
      dataOf(
        await client.POST('/api/v1/requests/{serviceRequest}/close', { params: { path: { serviceRequest: id } } }),
      ),
    onSuccess: () => changed(),
  });
}

/** A new reply (no `id`), or a change to the account's own. */
export interface SaveReply {
  readonly id?: string;
  readonly body: ReplyBody | ReplyChange;
}

export function useSaveReply(requestId: string): UseMutationResult<RequestReply, ApiError, SaveReply> {
  const client = useApiClient();
  const changed = useRequestsChanged();

  return useMutation<RequestReply, ApiError, SaveReply>({
    mutationFn: async ({ id, body }) =>
      id === undefined
        ? (dataOf(
            await client.POST('/api/v1/requests/{serviceRequest}/replies', {
              params: { path: { serviceRequest: requestId } },
              body: body as ReplyBody,
            }),
          ) as RequestReply)
        : (dataOf(
            await client.PATCH('/api/v1/requests/{serviceRequest}/replies/{id}', {
              params: { path: { serviceRequest: requestId, id, reply: id } },
              body: body as ReplyChange,
            }),
          ) as RequestReply),
    onSuccess: () => changed(),
  });
}
