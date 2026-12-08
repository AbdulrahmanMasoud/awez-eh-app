import type { MetadataRoute } from 'next';

import { areaSetup } from '@/components/browse/area-config';
import { serverConfig } from '@/config';
import { type Area, areas } from '@/lib/browse/areas';
import { listingPathsOf } from '@/lib/sitemap';

/**
 * Drawn when asked, not at build time (the build has no API to read the listings from); the
 * backend's sitemap it reads is kept for an hour, as the listings change by the hour.
 */
export const dynamic = 'force-dynamic';

const keptFor = 3600;

const pages = ['/', '/categories', '/about', '/privacy', '/terms'];

/** The backend's own sitemap: the published listings, the query it keeps for what guests read. */
async function listings(apiUrl: string): Promise<ReturnType<typeof listingPathsOf>> {
  try {
    const answer = await fetch(`${apiUrl}/sitemap.xml`, { next: { revalidate: keptFor } });

    return answer.ok ? listingPathsOf(await answer.text()) : [];
  } catch {
    // The site's own pages are still a sitemap while the API is away.
    return [];
  }
}

/**
 * The site's public pages: the home, the areas and each of their districts, the published
 * listings, and the about, privacy and terms pages. The signed-in screens are not in it
 * (`robots.ts` keeps crawlers out of them).
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { apiUrl, siteUrl } = serverConfig();
  const names = Object.keys(areas) as Area[];
  const [setups, found] = await Promise.all([
    Promise.all(names.map(async (area) => ({ area, setup: await areaSetup(area, 'ar') }))),
    listings(apiUrl),
  ]);

  return [
    ...pages.map((path) => ({ url: `${siteUrl}${path === '/' ? '' : path}` })),
    ...setups.flatMap(({ area, setup }) => [
      { url: `${siteUrl}${areas[area].path}` },
      ...setup.districts.map((district) => ({ url: `${siteUrl}${areas[area].path}/district/${district.value}` })),
    ]),
    ...found.map(({ path, lastModified }) => ({
      url: `${siteUrl}${path}`,
      ...(lastModified === undefined ? {} : { lastModified }),
    })),
  ];
}
