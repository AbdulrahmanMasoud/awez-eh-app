import { cookies } from 'next/headers';

import { appConfig } from '@/config';

/**
 * The session is the Sanctum token in an httpOnly cookie: the server reads it, browser
 * JavaScript cannot (CLAUDE.md rule 3). Nothing here returns the token to a response body.
 */
export async function sessionToken(): Promise<string | null> {
  return (await cookies()).get(appConfig.sessionCookie)?.value ?? null;
}

export async function startSession(token: string, request: Request): Promise<void> {
  (await cookies()).set(appConfig.sessionCookie, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecure(request),
    path: '/',
    maxAge: appConfig.sessionMaxAge,
  });
}

export async function endSession(): Promise<void> {
  (await cookies()).delete(appConfig.sessionCookie);
}

/**
 * `Secure` everywhere but plain local HTTP, where a browser would drop the cookie. Behind the
 * production proxy the request arrives as HTTP, so the host decides, not the scheme.
 */
export function isSecure(request: Request): boolean {
  const host = (request.headers.get('x-forwarded-host') ?? request.headers.get('host') ?? new URL(request.url).host)
    .split(':')[0]
    ?.toLowerCase();

  return !(host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || (host?.endsWith('.localhost') ?? false));
}
