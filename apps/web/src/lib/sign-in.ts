'use client';

import { type ApiError, isApiError } from '@awez/api';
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
