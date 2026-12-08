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
  AvailabilityBody,
  Booking,
  BookingRow,
  IncomingBooking,
  MoveBody,
  RescheduleBody,
  Review,
  ReviewBody,
  ReviewReplyBody,
  UrgentBody,
  UrgentJob,
  UrgentJobOffer,
  UrgentRequest,
  UrgentStats,
  VisitBody,
} from './types';

/*
 * The bookings hooks (BUILD_PLAN W6): the account's bookings and the incoming ones, a booking's
 * page and its moves, a visit, a review and its reply, the urgent request a resident follows,
 * and craftsman mode. Every write marks the bookings' cache stale.
 */

/** How often a live screen asks again: an urgent request waiting for offers, a craftsman's jobs. */
export const LIVE_INTERVAL_MS = 4000;

export interface BookingRows {
  /** The account's own bookings, as the resident. */
  readonly mine: BookingRow;
  /** The bookings asked of the account: its craftsman profile's visits, its properties' viewings. */
  readonly incoming: IncomingBooking;
}

export type BookingListKind = keyof BookingRows;

export interface CursorPage<Row> {
  readonly rows: readonly Row[];
  readonly next: string | null;
}

interface Answer<Row> {
  data?: { data?: Row[]; meta?: { next_cursor?: string | null } };
}

function pageOf<Row>(result: Answer<Row>): CursorPage<Row> {
  return { rows: dataOf(result), next: result.data?.meta?.next_cursor ?? null };
}

async function bookingPage<Kind extends BookingListKind>(
  client: ApiClient,
  kind: Kind,
  cursor: string | undefined,
  signal: AbortSignal,
): Promise<CursorPage<BookingRows[Kind]>> {
  const query = cursor === undefined ? {} : { cursor };

  return (
    kind === 'mine'
      ? pageOf(await client.GET('/api/v1/me/bookings', { params: { query }, signal }))
      : pageOf(await client.GET('/api/v1/me/bookings/incoming', { params: { query }, signal }))
  ) as CursorPage<BookingRows[Kind]>;
}

export function useBookingList<Kind extends BookingListKind>(
  kind: Kind,
): UseInfiniteQueryResult<InfiniteData<CursorPage<BookingRows[Kind]>, string | undefined>, ApiError> {
  const client = useApiClient();

  return useInfiniteQuery({
    queryKey: queryKeys.bookingList(kind),
    queryFn: ({ pageParam, signal }) => bookingPage(client, kind, pageParam, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next ?? undefined,
  });
}

// The generated paths name each id twice (the docs generator's doing): both are filled.
export function useBooking(id: string): UseQueryResult<Booking, ApiError> {
  const client = useApiClient();

  return useQuery<Booking, ApiError>({
    queryKey: queryKeys.booking(id),
    queryFn: async ({ signal }) =>
      dataOf(await client.GET('/api/v1/bookings/{id}', { params: { path: { id, booking: id } }, signal })),
  });
}

function useBookingsChanged(): () => Promise<void> {
  const queryClient = useQueryClient();

  return () => queryClient.invalidateQueries({ queryKey: queryKeys.bookings() });
}

/** What the API answers to a new booking: at least its id. */
export interface CreatedBooking {
  readonly id?: string;
}

export function useBookVisit(providerId: string): UseMutationResult<CreatedBooking, ApiError, VisitBody> {
  const client = useApiClient();
  const changed = useBookingsChanged();

  return useMutation<CreatedBooking, ApiError, VisitBody>({
    mutationFn: async (body) =>
      dataOf(
        await client.POST('/api/v1/providers/{provider_id}/bookings', {
          params: { path: { provider_id: providerId, provider: providerId } },
          body,
        }),
      ),
    onSuccess: () => changed(),
  });
}

/** A move the API allows (`allowed_actions`), with its optional reason. */
export interface BookingMove {
  readonly move: string;
  readonly body?: MoveBody;
}

export function useMoveBooking(id: string): UseMutationResult<Booking, ApiError, BookingMove> {
  const client = useApiClient();
  const changed = useBookingsChanged();

  return useMutation<Booking, ApiError, BookingMove>({
    mutationFn: async ({ move, body }) =>
      dataOf(
        await client.POST('/api/v1/bookings/{booking_id}/{move}', {
          params: { path: { booking_id: id, booking: id, move } },
          body: body ?? {},
        }),
      ),
    onSuccess: () => changed(),
  });
}

export function useRescheduleBooking(id: string): UseMutationResult<Booking, ApiError, RescheduleBody> {
  const client = useApiClient();
  const changed = useBookingsChanged();

  return useMutation<Booking, ApiError, RescheduleBody>({
    mutationFn: async (body) =>
      dataOf(
        await client.POST('/api/v1/bookings/{booking_id}/reschedule', {
          params: { path: { booking_id: id, booking: id } },
          body,
        }),
      ),
    onSuccess: () => changed(),
  });
}

export function useReviewBooking(id: string): UseMutationResult<unknown, ApiError, ReviewBody> {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const changed = useBookingsChanged();

  return useMutation<unknown, ApiError, ReviewBody>({
    mutationFn: async (body): Promise<unknown> =>
      dataOf(
        await client.POST('/api/v1/bookings/{booking_id}/review', {
          params: { path: { booking_id: id, booking: id } },
          body,
        }),
      ),
    onSuccess: async () => {
      await Promise.all([changed(), queryClient.invalidateQueries({ queryKey: ['reviews'] })]);
    },
  });
}

/** An urgent request, asked again while it waits for a craftsman. */
export function useUrgentRequest(id: string): UseQueryResult<UrgentRequest, ApiError> {
  const client = useApiClient();

  return useQuery<UrgentRequest, ApiError>({
    queryKey: queryKeys.urgent(id),
    queryFn: async ({ signal }) =>
      dataOf(
        await client.GET('/api/v1/urgent/{booking_id}', { params: { path: { booking_id: id, booking: id } }, signal }),
      ),
    refetchInterval: (query) =>
      query.state.data?.stage === 'searching' || query.state.data?.stage === 'choosing' ? LIVE_INTERVAL_MS : false,
  });
}

export function useCreateUrgent(): UseMutationResult<CreatedBooking, ApiError, UrgentBody> {
  const client = useApiClient();
  const changed = useBookingsChanged();

  return useMutation<CreatedBooking, ApiError, UrgentBody>({
    mutationFn: async (body) => dataOf(await client.POST('/api/v1/urgent', { body })),
    onSuccess: () => changed(),
  });
}

export function useAcceptUrgentOffer(id: string): UseMutationResult<Booking, ApiError, string> {
  const client = useApiClient();
  const changed = useBookingsChanged();

  return useMutation<Booking, ApiError, string>({
    mutationFn: async (providerId) =>
      dataOf(
        await client.POST('/api/v1/urgent/{booking_id}/accept/{provider_id}', {
          params: { path: { booking_id: id, booking: id, provider_id: providerId, provider: providerId } },
        }),
      ),
    onSuccess: () => changed(),
  });
}

// Craftsman mode.

export function useUrgentJobs(live: boolean): UseQueryResult<readonly UrgentJob[], ApiError> {
  const client = useApiClient();

  return useQuery<readonly UrgentJob[], ApiError>({
    queryKey: queryKeys.urgentJobs(),
    queryFn: async ({ signal }) => dataOf(await client.GET('/api/v1/me/provider/urgent', { signal })),
    refetchInterval: live ? LIVE_INTERVAL_MS : false,
  });
}

export function useUrgentStats(): UseQueryResult<UrgentStats, ApiError> {
  const client = useApiClient();

  return useQuery<UrgentStats, ApiError>({
    queryKey: queryKeys.urgentStats(),
    queryFn: async ({ signal }) => dataOf(await client.GET('/api/v1/me/provider/urgent-stats', { signal })),
  });
}

export function useSetAvailability(): UseMutationResult<unknown, ApiError, AvailabilityBody> {
  const client = useApiClient();
  const queryClient = useQueryClient();

  return useMutation<unknown, ApiError, AvailabilityBody>({
    mutationFn: async (body): Promise<unknown> =>
      dataOf(await client.PUT('/api/v1/me/provider/availability', { body })),
    onSuccess: async (provider) => {
      queryClient.setQueryData(queryKeys.myProvider(), provider);
      await queryClient.invalidateQueries({ queryKey: queryKeys.urgentJobs() });
    },
  });
}

/** A craftsman's answer to an urgent job: an offer (minutes and price), or no offer (`null`). */
export interface JobAnswer {
  readonly bookingId: string;
  readonly offer: UrgentJobOffer | null;
}

export function useAnswerUrgentJob(): UseMutationResult<unknown, ApiError, JobAnswer> {
  const client = useApiClient();
  const queryClient = useQueryClient();

  return useMutation<unknown, ApiError, JobAnswer>({
    mutationFn: async ({ bookingId, offer }): Promise<unknown> => {
      const path = { booking_id: bookingId, booking: bookingId };

      return offer === null
        ? dataOf(await client.POST('/api/v1/urgent/{booking_id}/decline', { params: { path } }))
        : dataOf(await client.POST('/api/v1/urgent/{booking_id}/offer', { params: { path }, body: offer }));
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.urgentJobs() }),
        queryClient.invalidateQueries({ queryKey: queryKeys.urgentStats() }),
      ]);
    },
  });
}

// A craftsman's reviews.

export function useProviderReviews(
  providerId: string,
): UseInfiniteQueryResult<InfiniteData<CursorPage<Review>, string | undefined>, ApiError> {
  const client = useApiClient();

  return useInfiniteQuery({
    queryKey: queryKeys.providerReviews(providerId),
    queryFn: async ({ pageParam, signal }) =>
      pageOf(
        await client.GET('/api/v1/providers/{provider_id}/reviews', {
          params: {
            path: { provider_id: providerId, provider: providerId },
            query: pageParam === undefined ? {} : { cursor: pageParam },
          },
          signal,
        }),
      ) as CursorPage<Review>,
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next ?? undefined,
    enabled: providerId !== '',
  });
}

export interface ReviewReply {
  readonly reviewId: string;
  readonly body: ReviewReplyBody;
}

export function useReplyToReview(providerId: string): UseMutationResult<unknown, ApiError, ReviewReply> {
  const client = useApiClient();
  const queryClient = useQueryClient();

  return useMutation<unknown, ApiError, ReviewReply>({
    mutationFn: async ({ reviewId, body }): Promise<unknown> =>
      dataOf(
        await client.POST('/api/v1/reviews/{review_id}/reply', {
          params: { path: { review_id: reviewId, review: reviewId } },
          body,
        }),
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.providerReviews(providerId) }),
  });
}
