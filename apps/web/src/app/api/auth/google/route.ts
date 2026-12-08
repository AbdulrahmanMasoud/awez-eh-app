import { resolveLocale } from '@awez/i18n';

import { serverConfig } from '@/config';
import { serverApi } from '@/server/api';
import { signInAnswer } from '@/server/auth';
import { errorResponse } from '@/server/responses';

/**
 * Sign-in with Google: the browser hands over the ID token Google gave it, the API checks it
 * against Google's keys and answers with a Sanctum token, which stays in the cookie. The ID
 * token is Google's, short-lived and useless without the API; ours never reaches the page.
 */
export async function POST(request: Request): Promise<Response> {
  if (serverConfig().googleClientId === '') {
    return errorResponse(request, 404, 'not_found', 'state.notFoundTitle');
  }

  const body: unknown = await request.json().catch(() => null);
  const credential = typeof body === 'object' && body !== null && 'credential' in body ? body.credential : null;

  // `fake:` tokens belong to the local route, which production does not have.
  if (
    typeof credential !== 'string' ||
    credential === '' ||
    credential.length > 8192 ||
    credential.startsWith('fake:')
  ) {
    return errorResponse(request, 422, 'validation_failed', 'signIn.googleFailed');
  }

  const api = serverApi({ locale: resolveLocale(request.headers.get('accept-language')) });

  return signInAnswer(request, api, credential);
}
