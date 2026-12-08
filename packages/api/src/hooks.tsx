'use client';

import {
  type UseMutationResult,
  type UseQueryResult,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { type ReactNode, createContext, useContext } from 'react';

import { type ApiClient, dataOf } from './client';
import type { ApiError } from './error';
import { queryKeys } from './keys';
import type {
  Account,
  AppConfig,
  District,
  NotificationGroups,
  NotificationPreferences,
  PhoneConfirmationStart,
  ProfileChange,
} from './types';

declare module '@tanstack/react-query' {
  /** Every query and mutation of the apps fails with an `ApiError`: the client throws nothing else. */
  interface Register {
    defaultError: ApiError;
  }
}

const ApiClientContext = createContext<ApiClient | null>(null);

/** Gives the hooks their client: each app builds its own (the proxy on the web, a token on a phone). */
export function ApiClientProvider({ client, children }: { client: ApiClient; children: ReactNode }): ReactNode {
  return <ApiClientContext value={client}>{children}</ApiClientContext>;
}

export function useApiClient(): ApiClient {
  const client = useContext(ApiClientContext);

  if (client === null) {
    throw new Error('useApiClient needs an ApiClientProvider above it.');
  }

  return client;
}

/** A hook's language is part of its key: the API translates what it answers. */
export function useAppConfig(locale: string): UseQueryResult<AppConfig, ApiError> {
  const client = useApiClient();

  return useQuery<AppConfig, ApiError>({
    queryKey: [...queryKeys.appConfig(), locale],
    queryFn: async ({ signal }) => dataOf(await client.GET('/api/v1/app/config', { signal })),
    staleTime: 5 * 60 * 1000,
  });
}

/**
 * The city's districts, for "where do you live?". They come with the places' options: the API
 * has no list of its own for them.
 */
export function useDistricts(locale: string): UseQueryResult<District[], ApiError> {
  const client = useApiClient();

  return useQuery<District[], ApiError>({
    queryKey: [...queryKeys.districts(), locale],
    queryFn: async ({ signal }) => dataOf(await client.GET('/api/v1/places/options', { signal })).districts ?? [],
    staleTime: 60 * 60 * 1000,
  });
}

/** What a mutation that answers with the account does with it: each app keeps its own session. */
export interface AccountMutationOptions {
  readonly onAccount?: (account: Account) => void;
}

function useAccountMutation<Variables>(
  run: (client: ApiClient, variables: Variables) => Promise<Account>,
  options: AccountMutationOptions,
): UseMutationResult<Account, ApiError, Variables> {
  const client = useApiClient();
  const queryClient = useQueryClient();

  return useMutation<Account, ApiError, Variables>({
    mutationFn: (variables) => run(client, variables),
    onSuccess: (account) => {
      queryClient.setQueryData(queryKeys.me(), account);
      options.onAccount?.(account);
    },
  });
}

/** Changes only the fields sent: the name, the language of notifications, the district. */
export function useUpdateProfile(
  options: AccountMutationOptions = {},
): UseMutationResult<Account, ApiError, ProfileChange> {
  return useAccountMutation(async (client, body) => dataOf(await client.PATCH('/api/v1/me', { body })), options);
}

export function useStartPhoneConfirmation(): UseMutationResult<PhoneConfirmationStart, ApiError, { phone: string }> {
  const client = useApiClient();

  return useMutation<PhoneConfirmationStart, ApiError, { phone: string }>({
    mutationFn: async (body) => dataOf(await client.POST('/api/v1/me/phone', { body })),
  });
}

export function useConfirmPhone(
  options: AccountMutationOptions = {},
): UseMutationResult<Account, ApiError, { code: string }> {
  return useAccountMutation(
    async (client, body) => dataOf(await client.POST('/api/v1/me/phone/confirm', { body })),
    options,
  );
}

/** Sends the picture as multipart `file`, the way the API takes every photo. */
export function useUploadAvatar(options: AccountMutationOptions = {}): UseMutationResult<Account, ApiError, Blob> {
  return useAccountMutation(
    async (client, file) =>
      dataOf(
        await client.PUT('/api/v1/me/avatar', {
          // The OpenAPI file names a binary part as a string; the serializer sends the file itself.
          body: { file: '' },
          bodySerializer: () => {
            const form = new FormData();

            form.append('file', file);

            return form;
          },
        }),
      ),
    options,
  );
}

export function useRemoveAvatar(options: AccountMutationOptions = {}): UseMutationResult<Account, ApiError, void> {
  return useAccountMutation(async (client) => dataOf(await client.DELETE('/api/v1/me/avatar')), options);
}

export function useNotificationPreferences(): UseQueryResult<NotificationPreferences, ApiError> {
  const client = useApiClient();

  return useQuery<NotificationPreferences, ApiError>({
    queryKey: queryKeys.notificationPreferences(),
    queryFn: async ({ signal }) => dataOf(await client.GET('/api/v1/me/notification-preferences', { signal })),
  });
}

/**
 * Switches groups on or off. The switch moves at once and goes back if the API refuses: the
 * caller shows the error's message.
 */
export function useUpdateNotificationPreferences(): UseMutationResult<
  NotificationPreferences,
  ApiError,
  NotificationGroups,
  { previous: NotificationPreferences | undefined }
> {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const key = queryKeys.notificationPreferences();

  return useMutation({
    mutationFn: async (push: NotificationGroups) =>
      dataOf(await client.PATCH('/api/v1/me/notification-preferences', { body: { push } })),
    onMutate: async (push) => {
      await queryClient.cancelQueries({ queryKey: key });

      const previous = queryClient.getQueryData<NotificationPreferences>(key);

      queryClient.setQueryData<NotificationPreferences>(key, { push: { ...previous?.push, ...push } });

      return { previous };
    },
    onError: (_error, _push, context) => {
      queryClient.setQueryData(key, context?.previous);
    },
    onSuccess: (preferences) => {
      queryClient.setQueryData(key, preferences);
    },
  });
}

export * from './publish-hooks';
export * from './request-hooks';
export * from './booking-hooks';
export * from './notification-hooks';
