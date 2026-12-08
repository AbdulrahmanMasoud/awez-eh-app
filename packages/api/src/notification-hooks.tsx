'use client';

import {
  type InfiniteData,
  type UseInfiniteQueryResult,
  type UseMutationResult,
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';

import { dataOf } from './client';
import type { ApiError } from './error';
import { useApiClient } from './hooks';
import { queryKeys } from './keys';
import type { AppNotification, DeviceTokenBody, NotificationsRead } from './types';

/*
 * Notifications and web push (BUILD_PLAN W7): the account's notifications, marking them read,
 * and this device's push token.
 */

export interface NotificationPage {
  readonly rows: readonly AppNotification[];
  readonly next: string | null;
}

type NotificationPages = InfiniteData<NotificationPage, string | undefined>;

export function useNotifications(): UseInfiniteQueryResult<NotificationPages, ApiError> {
  const client = useApiClient();

  return useInfiniteQuery({
    queryKey: queryKeys.notifications(),
    queryFn: async ({ pageParam, signal }) => {
      const answer = await client.GET('/api/v1/me/notifications', {
        params: { query: pageParam === undefined ? {} : { cursor: pageParam } },
        signal,
      });

      return { rows: dataOf(answer), next: answer.data?.meta?.next_cursor ?? null };
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next ?? undefined,
  });
}

/**
 * Marks some (`ids`) or all (`all: true`) read. The list shows them read at once; the answer is
 * how many are still unread, which the caller hands to whatever shows the count.
 */
export function useMarkNotificationsRead(
  options: { onUnread?: (unread: number) => void } = {},
): UseMutationResult<number, ApiError, NotificationsRead> {
  const client = useApiClient();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (body: NotificationsRead) =>
      dataOf(await client.POST('/api/v1/me/notifications/read', { body })).unread ?? 0,
    onMutate: (body) => {
      const now = new Date().toISOString();
      const read = (row: AppNotification): AppNotification =>
        (row.read_at === null || row.read_at === undefined) &&
        (body.all === true || (row.id !== undefined && body.ids?.includes(row.id) === true))
          ? { ...row, read_at: now }
          : row;

      queryClient.setQueryData<NotificationPages>(queryKeys.notifications(), (pages) =>
        pages === undefined
          ? pages
          : { ...pages, pages: pages.pages.map((page) => ({ ...page, rows: page.rows.map(read) })) },
      );
    },
    onSuccess: (unread) => options.onUnread?.(unread),
    // A refusal leaves the list as the API has it.
    onError: () => queryClient.invalidateQueries({ queryKey: queryKeys.notifications() }),
  });
}

/** Hands this device's push token to the API (`platform: web` for the site). */
export function useSaveDeviceToken(): UseMutationResult<void, ApiError, DeviceTokenBody> {
  const client = useApiClient();

  return useMutation({
    mutationFn: async (body: DeviceTokenBody) => {
      dataOf(await client.PUT('/api/v1/me/device-token', { body }));
    },
  });
}
