import { resolveLocale } from '@awez/i18n';

import { serverApi } from '@/server/api';
import { sessionAnswer } from '@/server/auth';
import { errorResponse, isCrossSite } from '@/server/responses';
import { endSession, sessionToken } from '@/server/session';

/** Deletes the token at the API, then the cookie. The cookie goes even when the API cannot be reached. */
export async function POST(request: Request): Promise<Response> {
  if (isCrossSite(request)) {
    return errorResponse(request, 403, 'cross_site_request', 'state.errorFallback');
  }

  const token = await sessionToken();

  if (token !== null) {
    const api = serverApi({ token, locale: resolveLocale(request.headers.get('accept-language')) });

    await api.POST('/api/v1/auth/sign-out').catch(() => undefined);
    await endSession();
  }

  return sessionAnswer(null);
}
