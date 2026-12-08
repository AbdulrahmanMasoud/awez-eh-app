import { type NextRequest, NextResponse } from 'next/server';

import { publicConfig, serverConfig } from '@/config';
import { contentSecurityPolicy, transportSecurity } from '@/server/security-headers';

/**
 * Every page gets a content security policy with a nonce of its own (BUILD_PLAN W8): Next.js
 * reads it from the request's header and puts it on the page's scripts. Pages are drawn per
 * request already (they read the language cookie), which a nonce needs.
 */
export function proxy(request: NextRequest): NextResponse {
  const config = serverConfig();
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const policy = contentSecurityPolicy({
    nonce,
    siteUrl: config.siteUrl,
    apiUrl: config.apiUrl,
    mediaOrigins: config.mediaOrigins,
    mapStyleUrl: publicConfig.mapStyleUrl,
    development: process.env.NODE_ENV === 'development',
  });
  const headers = new Headers(request.headers);

  headers.set('Content-Security-Policy', policy);

  const response = NextResponse.next({ request: { headers } });
  const transport = transportSecurity(config.siteUrl);

  response.headers.set('Content-Security-Policy', policy);

  if (transport !== null) {
    response.headers.set('Strict-Transport-Security', transport);
  }

  return response;
}

export const config = {
  matcher: [
    {
      // Pages only: not the API routes, the build's files, the icons, the worker or the manifest.
      source:
        '/((?!api/|_next/static|_next/image|icons/|sw\\.js|swe-worker|manifest\\.webmanifest|robots\\.txt|sitemap\\.xml).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
};
