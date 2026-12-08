import { dataOf } from '@awez/api';
import { resolveLocale } from '@awez/i18n';

import { serverApi } from '@/server/api';
import { apiErrorResponse } from '@/server/auth';
import { typedPhone } from '@/server/phone-sign-in';
import { errorResponse, isCrossSite, noStore } from '@/server/responses';

/**
 * Starting a phone sign-in: the API answers what the page does next (a code of `length`
 * digits, or a WhatsApp link and a challenge to wait for). No token yet, so nothing is kept.
 */
export async function POST(request: Request): Promise<Response> {
  if (isCrossSite(request)) {
    return errorResponse(request, 403, 'cross_site_request', 'state.errorFallback');
  }

  const body: unknown = await request.json().catch(() => null);
  const phone = typeof body === 'object' && body !== null && 'phone' in body ? body.phone : null;

  if (typeof phone !== 'string' || !typedPhone.test(phone)) {
    return errorResponse(request, 422, 'validation_failed', 'form.phoneInvalid');
  }

  const api = serverApi({ locale: resolveLocale(request.headers.get('accept-language')) });

  try {
    const started = dataOf(await api.POST('/api/v1/auth/phone/start', { body: { phone } }));

    return Response.json({ data: started }, { headers: noStore });
  } catch (error) {
    return apiErrorResponse(request, error);
  }
}
