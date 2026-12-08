import { describe, expect, it } from 'vitest';

import { listingPathsOf } from './sitemap';

const property = '01a21316-8aab-7989-8a1e-c2f7df9418c3';
const provider = '01a21316-8bc8-7947-a014-23afdb1dff8f';

const backendSitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>http://localhost:8020</loc></url>
  <url><loc>http://localhost:8020/properties-for-rent</loc></url>
  <url><loc>http://localhost:8020/properties-for-rent/residential-1</loc></url>
  <url><loc>http://localhost:8020/p/${property}</loc><lastmod>2026-12-01T10:00:00Z</lastmod></url>
  <url><loc>http://localhost:8020/c/${provider}</loc></url>
  <url><loc>http://localhost:8020/s/${provider}</loc></url>
  <url><loc>http://localhost:8020/u/${property}</loc></url>
  <url><loc>http://localhost:8020/p/not-an-id</loc></url>
</urlset>`;

describe("the published listings, from the backend's sitemap", () => {
  it("takes the share pages and names them by this site's pages, with their date", () => {
    expect(listingPathsOf(backendSitemap)).toEqual([
      { path: `/real-estate/${property}`, lastModified: '2026-12-01T10:00:00Z' },
      { path: `/services/${provider}`, lastModified: undefined },
      { path: `/places/${provider}`, lastModified: undefined },
      { path: `/used/${property}`, lastModified: undefined },
    ]);
  });

  it('leaves out the home, the index pages and anything it cannot read', () => {
    expect(listingPathsOf('')).toEqual([]);
    expect(listingPathsOf('<html>not a sitemap</html>')).toEqual([]);
  });
});
