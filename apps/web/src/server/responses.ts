import { createTranslator, resolveLocale } from '@awez/i18n';
import type { MessageKey } from '@awez/i18n';

/** An error of the app's own routes, in the API's shape, so the client reads one kind of error. */
export function errorResponse(request: Request, status: number, code: string, message: MessageKey): Response {
  const t = createTranslator(resolveLocale(request.headers.get('accept-language')));

  return Response.json({ message: t(message), code, errors: {} }, { status, headers: noStore });
}

/** Personal answers are never stored by a browser or a proxy. */
export const noStore = { 'Cache-Control': 'no-store' } as const;

/**
 * A write must come from the app's own pages. SameSite=Lax already keeps the cookie off
 * cross-site writes; this refuses them outright when the browser names another origin.
 */
export function isCrossSite(request: Request): boolean {
  const origin = request.headers.get('origin');

  if (origin === null) {
    return false;
  }

  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host') ?? new URL(request.url).host;

  try {
    return new URL(origin).host !== host;
  } catch {
    return true;
  }
}
