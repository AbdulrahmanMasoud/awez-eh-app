import { type ApiClient, type DataOf, dataOf } from '@awez/api';

import type { SignedIn } from './auth';

/**
 * Phone sign-in at the API (the backend's step 4.5), from the site's own routes: the page
 * never holds the token, as with Google. The device is always `web`.
 */

/** An Egyptian mobile as typed, before the API checks it; generous, the API decides. */
export const typedPhone = /^[+\d\s٠-٩-]{8,20}$/;

/** The code as typed: digits only, as long as the API's codes may be (6 to 12; WhatsApp's are 6). */
export const typedCode = /^\d{4,12}$/;

const uuid = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;

export function isChallengeId(value: unknown): value is string {
  return typeof value === 'string' && uuid.test(value);
}

/** The token from a code: the account whose confirmed number it is, or a new one (201). */
export async function verifyPhoneCode(api: ApiClient, phone: string, code: string): Promise<SignedIn> {
  const answer = await api.POST('/api/v1/auth/phone/verify', { body: { phone, code, device_name: 'web' } });

  return signedIn(dataOf(answer), answer.response.status);
}

/** What the challenge answers: its status while waiting (202), the token once (200 or 201). */
type Claimed = DataOf<'getAuthPhoneChallengesChallenge'> | { status?: string; expires_at?: string };

/** A WhatsApp sign-in: `null` while the message has not arrived, the token once it has. */
export async function claimPhoneChallenge(api: ApiClient, challenge: string): Promise<SignedIn | null> {
  const answer = await api.GET('/api/v1/auth/phone/challenges/{challenge}', {
    params: { path: { challenge }, query: { device_name: 'web' } },
  });

  const data = dataOf<Claimed>(answer);

  // 202: the message has not arrived; its answer is the challenge's status, not a token.
  if (answer.response.status === 202 || !('token' in data)) {
    return null;
  }

  return signedIn(data, answer.response.status);
}

function signedIn(data: { token?: string; user?: SignedIn['user']; needs_phone?: boolean }, status: number): SignedIn {
  if (data.token === undefined || data.user === undefined) {
    throw new Error('The API signed in without a token or an account.');
  }

  return { token: data.token, user: data.user, needsPhone: data.needs_phone ?? false, created: status === 201 };
}
