'use client';

import type { Account, ApiError } from '@awez/api';
import { useI18n } from '@awez/i18n/react';
import {
  type UseMutationResult,
  type UseQueryResult,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { appRoute } from './app-route';
import { dropOfflineCache } from './offline-cache';
import { clearAllDrafts } from './publish/draft';
import { forgetPush } from './push/push';

/** What `/api/auth/session` says: who is signed in. The token stays in its cookie. */
export interface Session {
  readonly signed_in: boolean;
  readonly user: Account | null;
  readonly needs_phone: boolean;
  /** True right after the sign-in that made the account. */
  readonly created?: boolean;
}

export const sessionKey = ['session'] as const;

export function useSession(): UseQueryResult<Session, ApiError> {
  const { locale } = useI18n();

  return useQuery<Session, ApiError>({
    queryKey: sessionKey,
    queryFn: async () => (await appRoute<{ data: Session }>('/api/auth/session', locale)).data,
    staleTime: 60 * 1000,
  });
}

/** What a changed account does to the session the screens read. */
export function useKeepAccount(): (account: Account) => void {
  const queryClient = useQueryClient();

  return (account) =>
    queryClient.setQueryData<Session>(sessionKey, {
      signed_in: true,
      user: account,
      needs_phone: account.needs_phone ?? false,
    });
}

/** The account's unread count as the API last said it (after marking some read), for the bells. */
export function useSetUnread(): (unread: number) => void {
  const queryClient = useQueryClient();

  return (unread) =>
    queryClient.setQueryData<Session>(sessionKey, (session) =>
      session === undefined || session.user === null
        ? session
        : { ...session, user: { ...session.user, unread_notifications: unread } },
    );
}

export function useDeleteAccount(): UseMutationResult<Session, ApiError, void> {
  const { locale } = useI18n();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () =>
      (await appRoute<{ data: Session }>('/api/auth/delete-account', locale, { method: 'POST' })).data,
    onSuccess: (session) => {
      queryClient.clear();
      clearAllDrafts();
      forgetPush();
      dropOfflineCache();
      queryClient.setQueryData(sessionKey, session);
    },
  });
}

export function useSignOut(): UseMutationResult<Session, ApiError, void> {
  const { locale } = useI18n();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => (await appRoute<{ data: Session }>('/api/auth/sign-out', locale, { method: 'POST' })).data,
    // Everything cached belonged to the account that left.
    onSuccess: (session) => {
      queryClient.clear();
      clearAllDrafts();
      forgetPush();
      dropOfflineCache();
      queryClient.setQueryData(sessionKey, session);
    },
  });
}
