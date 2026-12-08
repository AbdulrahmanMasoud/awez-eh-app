import { type Account, type ApiClient, type DataOf, dataOf, isApiError } from '@awez/api';

import { errorResponse, isCrossSite, noStore } from './responses';
import { startSession } from './session';

/** The account as sign-in answers it: the same resource as `GET /me`. */
export type SignedInAccount =
  | NonNullable<Awaited<ReturnType<typeof signInWithIdToken>>['user']>
  | NonNullable<DataOf<'postAuthPhoneVerify'>['user']>;

/** What the browser learns about the session. Never the token. */
export interface SessionAnswer {
  readonly data: {
    readonly signed_in: boolean;
    readonly user: Account | SignedInAccount | null;
    readonly needs_phone: boolean;
    /** True when this sign-in made the account: the app shows its onboarding once. */
    readonly created?: boolean;
    /** A WhatsApp sign-in whose message has not arrived yet: ask again. */
    readonly pending?: boolean;
  };
}

export function sessionAnswer(
  user: Account | SignedInAccount | null,
  needsPhone = user?.needs_phone ?? false,
  created = false,
): Response {
  const body: SessionAnswer = {
    data: { signed_in: user !== null, user, needs_phone: needsPhone, ...(created ? { created } : {}) },
  };

  return Response.json(body, { headers: noStore });
}

/** An API error passed on as it came: its message is already translated. */
export function apiErrorResponse(request: Request, error: unknown): Response {
  if (isApiError(error) && error.status > 0 && error.code !== 'unexpected_response') {
    return Response.json(
      // The API's `errors` as it sent them: field messages, and facts such as `attempts_left`.
      { message: error.message, code: error.code, errors: error.details },
      { status: error.status, headers: noStore },
    );
  }

  return errorResponse(request, 502, 'api_unreachable', 'state.errorFallback');
}

/** Signs in at the API with an ID token and gives back the token apart from what may be shown. */
export async function signInWithIdToken(api: ApiClient, idToken: string) {
  const answer = await api.POST('/api/v1/auth/google', { body: { id_token: idToken, device_name: 'web' } });
  const { token, user, needs_phone: needsPhone } = dataOf(answer);

  if (token === undefined || user === undefined) {
    throw new Error('The API signed in without a token or an account.');
  }

  // The API answers 201 for an account it just made, 200 for one it knew.
  return { token, user, needsPhone: needsPhone ?? false, created: answer.response.status === 201 };
}

/** What a sign-in at the API gave: the token, kept apart from what the page may see. */
export interface SignedIn {
  readonly token: string;
  readonly user: SignedInAccount;
  readonly needsPhone: boolean;
  readonly created: boolean;
}

/**
 * A sign-in route's whole work, whatever the method: ask the API, keep the Sanctum token in
 * the cookie, and answer with the account only.
 */
export async function signedInAnswer(request: Request, exchange: () => Promise<SignedIn>): Promise<Response> {
  if (isCrossSite(request)) {
    return errorResponse(request, 403, 'cross_site_request', 'state.errorFallback');
  }

  try {
    const { token, user, needsPhone, created } = await exchange();

    await startSession(token, request);

    return sessionAnswer(user, needsPhone, created);
  } catch (error) {
    return apiErrorResponse(request, error);
  }
}

/** Sign-in with an ID token (Google, or `fake:` locally). */
export async function signInAnswer(request: Request, api: ApiClient, idToken: string): Promise<Response> {
  return signedInAnswer(request, () => signInWithIdToken(api, idToken));
}
