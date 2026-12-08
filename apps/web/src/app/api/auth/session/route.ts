import { dataOf, isApiError } from '@awez/api';
import { resolveLocale } from '@awez/i18n';

import { serverApi } from '@/server/api';
import { apiErrorResponse, sessionAnswer } from '@/server/auth';
import { endSession, sessionToken } from '@/server/session';

/** Whether someone is signed in, and the account the API gives for them. */
export async function GET(request: Request): Promise<Response> {
  const token = await sessionToken();

  if (token === null) {
    return sessionAnswer(null);
  }

  const api = serverApi({ token, locale: resolveLocale(request.headers.get('accept-language')) });

  try {
    return sessionAnswer(dataOf(await api.GET('/api/v1/me')));
  } catch (error) {
    if (isApiError(error) && error.isUnauthenticated) {
      await endSession();

      return sessionAnswer(null);
    }

    return apiErrorResponse(request, error);
  }
}
