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

import { appRoute, jsonBody } from './browser-api';

/** What `/api/auth/session` says: who is signed in. The token stays in its cookie. */
export interface Session {
  readonly signed_in: boolean;
  readonly user: Account | null;
  readonly needs_phone: boolean;
}

const sessionKey = ['session'] as const;

export function useSession(): UseQueryResult<Session, ApiError> {
  const { locale } = useI18n();

  return useQuery<Session, ApiError>({
    queryKey: sessionKey,
    queryFn: async () => (await appRoute<{ data: Session }>('/api/auth/session', locale)).data,
    staleTime: 60 * 1000,
  });
}

/** Local development only: the route answers 404 anywhere else. */
export function useFakeSignIn(): UseMutationResult<Session, ApiError, string> {
  const { locale } = useI18n();
  const queryClient = useQueryClient();

  return useMutation<Session, ApiError, string>({
    mutationFn: async (email) =>
      (await appRoute<{ data: Session }>('/api/auth/fake', locale, jsonBody({ email }))).data,
    onSuccess: (session) => queryClient.setQueryData(sessionKey, session),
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
      queryClient.setQueryData(sessionKey, session);
    },
  });
}
