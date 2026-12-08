import { resolveLocale } from '@awez/i18n';

import { serverConfig } from '@/config';
import { serverApi } from '@/server/api';
import { signInAnswer } from '@/server/auth';
import { errorResponse } from '@/server/responses';

const email = /^[^\s@:]+@[^\s@:]+\.[^\s@:]+$/;

/**
 * Local sign-in as `fake:<email>`, for development against a backend with its fake driver.
 * It does not exist in production: 404, whatever the switch says.
 */
export async function POST(request: Request): Promise<Response> {
  if (!serverConfig().fakeSignIn) {
    return errorResponse(request, 404, 'not_found', 'state.notFoundTitle');
  }

  const body: unknown = await request.json().catch(() => null);
  const address = typeof body === 'object' && body !== null && 'email' in body ? body.email : null;

  if (typeof address !== 'string' || !email.test(address) || address.length > 200) {
    return errorResponse(request, 422, 'validation_failed', 'account.devSignInInvalid');
  }

  const api = serverApi({ locale: resolveLocale(request.headers.get('accept-language')) });

  return signInAnswer(request, api, `fake:${address}`);
}
