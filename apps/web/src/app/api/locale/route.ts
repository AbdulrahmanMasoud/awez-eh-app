import { isLocale } from '@awez/i18n';
import { cookies } from 'next/headers';

import { appConfig } from '@/config';
import { errorResponse, isCrossSite } from '@/server/responses';
import { isSecure } from '@/server/session';

/** Remembers the language the resident chose. */
export async function POST(request: Request): Promise<Response> {
  if (isCrossSite(request)) {
    return errorResponse(request, 403, 'cross_site_request', 'state.errorFallback');
  }

  const body: unknown = await request.json().catch(() => null);
  const locale: unknown = typeof body === 'object' && body !== null && 'locale' in body ? body.locale : null;

  if (!isLocale(locale)) {
    return errorResponse(request, 422, 'validation_failed', 'state.errorFallback');
  }

  (await cookies()).set(appConfig.localeCookie, locale, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecure(request),
    path: '/',
    maxAge: appConfig.localeMaxAge,
  });

  return Response.json({ data: { locale } });
}
