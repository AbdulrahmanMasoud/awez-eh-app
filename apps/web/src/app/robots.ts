import type { MetadataRoute } from 'next';

import { serverConfig } from '@/config';

/**
 * The public pages are for everyone; the account, the signed-in screens, sign-in and the proxy
 * are not pages to index (they also answer `noindex`).
 */
export default function robots(): MetadataRoute.Robots {
  const { siteUrl } = serverConfig();

  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [
        '/api/',
        '/me',
        '/notifications',
        '/bookings',
        '/urgent',
        '/requests',
        '/add',
        '/search',
        '/sign-in',
        '/welcome',
        '/offline',
      ],
    },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
