'use client';

import { ApiError, type PhoneSignInStart, isApiError } from '@awez/api';
import { useI18n } from '@awez/i18n/react';
import { useCallback, useState } from 'react';

import { appRoute, jsonBody } from './app-route';
import type { Session } from './session';

/** A sign-in in progress: what the screen shows of it. */
export interface SignIn {
  readonly signIn: (value: string) => void;
  readonly isPending: boolean;
  readonly error: ApiError | null;
  /** The session the server started, once it has. */
  readonly session: Session | null;
}

/**
 * One call to a sign-in route of the app. Plain state, not the query cache: the sign-in screen
 * is reached by anyone, signed out, and the page it leads to reads the session afresh, so the
 * cache would only add to its first load (CLAUDE.md, budgets).
 */
function useSignInRoute(path: string, field: string): SignIn {
  const { locale } = useI18n();
  const [state, setState] = useState<Pick<SignIn, 'isPending' | 'error' | 'session'>>({
    isPending: false,
    error: null,
    session: null,
  });

  const signIn = useCallback(
    (value: string) => {
      setState({ isPending: true, error: null, session: null });
      appRoute<{ data: Session }>(path, locale, jsonBody({ [field]: value })).then(
        ({ data }) => setState({ isPending: false, error: null, session: data }),
        (error: unknown) => setState({ isPending: false, error: isApiError(error) ? error : null, session: null }),
      );
    },
    [path, field, locale],
  );

  return { ...state, signIn };
}

/** Hands Google's ID token to the server, which exchanges it and keeps our token in its cookie. */
export function useGoogleSignIn(): SignIn {
  return useSignInRoute('/api/auth/google', 'credential');
}

/** Local development only: the route answers 404 anywhere else. */
export function useFakeSignIn(): SignIn {
  return useSignInRoute('/api/auth/fake', 'email');
}

/** A call to one of the phone sign-in routes, in plain state for the same reason as above. */
export interface RouteCall<Input, Output> {
  readonly call: (input: Input, onSuccess?: (output: Output) => void) => void;
  readonly isPending: boolean;
  readonly isSuccess: boolean;
  readonly error: ApiError | null;
}

function useRouteCall<Input, Output>(path: string): RouteCall<Input, Output> {
  const { locale } = useI18n();
  const [state, setState] = useState<Omit<RouteCall<Input, Output>, 'call'>>({
    isPending: false,
    isSuccess: false,
    error: null,
  });

  const call = useCallback(
    (input: Input, onSuccess?: (output: Output) => void) => {
      setState({ isPending: true, isSuccess: false, error: null });
      appRoute<{ data: Output }>(path, locale, jsonBody(input)).then(
        ({ data }) => {
          setState({ isPending: false, isSuccess: true, error: null });
          onSuccess?.(data);
        },
        (error: unknown) =>
          setState({
            isPending: false,
            isSuccess: false,
            error: isApiError(error) ? error : new ApiError('', 'unexpected_response', 0),
          }),
      );
    },
    [path, locale],
  );

  return { ...state, call };
}

/** Asks the API to start a phone sign-in; it answers what the page does next. */
export function useStartPhoneSignIn(): RouteCall<{ phone: string }, PhoneSignInStart> {
  return useRouteCall('/api/auth/phone/start');
}

/** The code for the number: the server keeps the token in its cookie and answers the session. */
export function useVerifyPhoneSignIn(): RouteCall<{ phone: string; code: string }, Session> {
  return useRouteCall('/api/auth/phone/verify');
}

/**
 * One look at a WhatsApp sign-in: the session once the message arrived (`signed_in`), or
 * `pending` while it has not.
 */
export function useClaimPhoneSignIn(): (challengeId: string) => Promise<Session & { readonly pending?: boolean }> {
  const { locale } = useI18n();

  return useCallback(
    async (challengeId: string) =>
      (
        await appRoute<{ data: Session & { pending?: boolean } }>(
          '/api/auth/phone/challenge',
          locale,
          jsonBody({ challenge_id: challengeId }),
        )
      ).data,
    [locale],
  );
}
