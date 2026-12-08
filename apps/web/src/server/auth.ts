import { type Account, type ApiClient, dataOf, isApiError } from '@awez/api';

import { errorResponse, noStore } from './responses';

/** The account as sign-in answers it: the same resource as `GET /me`. */
type SignedInAccount = NonNullable<Awaited<ReturnType<typeof signInWithIdToken>>['user']>;

/** What the browser learns about the session. Never the token. */
export interface SessionAnswer {
  readonly data: {
    readonly signed_in: boolean;
    readonly user: Account | SignedInAccount | null;
    readonly needs_phone: boolean;
  };
}

export function sessionAnswer(
  user: Account | SignedInAccount | null,
  needsPhone = user?.needs_phone ?? false,
): Response {
  const body: SessionAnswer = { data: { signed_in: user !== null, user, needs_phone: needsPhone } };

  return Response.json(body, { headers: noStore });
}

/** An API error passed on as it came: its message is already translated. */
export function apiErrorResponse(request: Request, error: unknown): Response {
  if (isApiError(error) && error.status > 0 && error.code !== 'unexpected_response') {
    return Response.json(
      { message: error.message, code: error.code, errors: error.errors },
      { status: error.status, headers: noStore },
    );
  }

  return errorResponse(request, 502, 'api_unreachable', 'state.errorFallback');
}

/** Signs in at the API with an ID token and gives back the token apart from what may be shown. */
export async function signInWithIdToken(api: ApiClient, idToken: string) {
  const {
    token,
    user,
    needs_phone: needsPhone,
  } = dataOf(await api.POST('/api/v1/auth/google', { body: { id_token: idToken, device_name: 'web' } }));

  if (token === undefined || user === undefined) {
    throw new Error('The API signed in without a token or an account.');
  }

  return { token, user, needsPhone: needsPhone ?? false };
}
