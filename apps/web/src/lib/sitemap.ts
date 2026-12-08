import { sitePathOf } from './redirects';

export interface ListingPath {
  readonly path: string;
  readonly lastModified: string | undefined;
}

const entry = /<url>\s*<loc>([^<]+)<\/loc>(?:\s*<lastmod>([^<]+)<\/lastmod>)?/g;
const sharePage = /^\/[pcsu]\/[0-9a-fA-F-]{36}$/;

/**
 * The published listings the backend's `sitemap.xml` names (its share pages, `/p/{id}` …, the
 * query it keeps for what a guest may read), as this site's pages. The home and the index pages
 * are left out: the site lists its own.
 */
export function listingPathsOf(xml: string): ListingPath[] {
  const paths: ListingPath[] = [];

  for (const [, location = '', lastModified] of xml.matchAll(entry)) {
    let pathname: string;

    try {
      pathname = new URL(location.trim()).pathname;
    } catch {
      continue;
    }

    if (sharePage.test(pathname)) {
      paths.push({ path: sitePathOf(pathname), lastModified: lastModified?.trim() });
    }
  }

  return paths;
}
