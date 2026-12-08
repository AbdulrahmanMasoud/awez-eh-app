import { resolveLocale } from '@awez/i18n';

import { serverApi } from '@/server/api';
import { type SessionAnswer, type SignedIn, apiErrorResponse, signedInAnswer } from '@/server/auth';
import { claimPhoneChallenge, isChallengeId } from '@/server/phone-sign-in';
import { errorResponse, isCrossSite, noStore } from '@/server/responses';

/**
 * Waiting for a WhatsApp sign-in: the page asks every few seconds. "Waiting" (202) until the
 * code arrives from the number, then the token, once, into the cookie. A POST, so no cache or
 * other site ever holds the answer.
 */
export async function POST(request: Request): Promise<Response> {
  if (isCrossSite(request)) {
    return errorResponse(request, 403, 'cross_site_request', 'state.errorFallback');
  }

  const body: unknown = await request.json().catch(() => null);
  const id = typeof body === 'object' && body !== null && 'challenge_id' in body ? body.challenge_id : null;

  if (!isChallengeId(id)) {
    return errorResponse(request, 422, 'validation_failed', 'state.errorFallback');
  }

  const api = serverApi({ locale: resolveLocale(request.headers.get('accept-language')) });
  let claimed: SignedIn | null;

  try {
    claimed = await claimPhoneChallenge(api, id);
  } catch (error) {
    return apiErrorResponse(request, error);
  }

  if (claimed === null) {
    const waiting: SessionAnswer = { data: { signed_in: false, user: null, needs_phone: false, pending: true } };

    return Response.json(waiting, { status: 202, headers: noStore });
  }

  const signedIn = claimed;

  return signedInAnswer(request, () => Promise.resolve(signedIn));
}
