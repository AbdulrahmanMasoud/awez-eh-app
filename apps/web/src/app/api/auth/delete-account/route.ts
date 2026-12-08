import { resolveLocale } from '@awez/i18n';

import { serverApi } from '@/server/api';
import { apiErrorResponse, sessionAnswer } from '@/server/auth';
import { errorResponse, isCrossSite } from '@/server/responses';
import { endSession, sessionToken } from '@/server/session';

/**
 * Deletes the account at the API, then the cookie. It is a route of its own, not a proxied
 * call, because the cookie must go in the same answer. A refusal (`last_super_admin`) is
 * passed on and the session stays.
 */
export async function POST(request: Request): Promise<Response> {
  if (isCrossSite(request)) {
    return errorResponse(request, 403, 'cross_site_request', 'state.errorFallback');
  }

  const token = await sessionToken();

  if (token === null) {
    return sessionAnswer(null);
  }

  const api = serverApi({ token, locale: resolveLocale(request.headers.get('accept-language')) });

  try {
    await api.DELETE('/api/v1/me');
  } catch (error) {
    return apiErrorResponse(request, error);
  }

  await endSession();

  return sessionAnswer(null);
}
