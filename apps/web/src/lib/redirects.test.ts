import { describe, expect, it } from 'vitest';

import { siteRedirects, sitePathOf } from './redirects';

const id = '01a21316-8aab-7989-8a1e-c2f7df9418c3';

describe('the paths of the API and the backend’s pages, on this site', () => {
  it.each([
    [`/properties/${id}`, `/real-estate/${id}`],
    [`/p/${id}`, `/real-estate/${id}`],
    [`/providers/${id}`, `/services/${id}`],
    [`/c/${id}`, `/services/${id}`],
    [`/s/${id}`, `/places/${id}`],
    [`/used-items/${id}`, `/used/${id}`],
    [`/u/${id}`, `/used/${id}`],
    [`/providers/${id}/reviews`, '/me/provider/reviews'],
    [`/me/provider/urgent/${id}`, '/me/provider/urgent'],
    [`/reports/${id}`, '/me'],
    ['/properties-for-rent', '/real-estate?purpose=rent'],
    ['/properties-for-rent/residential-1', '/real-estate?purpose=rent'],
    ['/properties-for-sale/industrial-zone', '/real-estate?purpose=sale'],
    ['/craftsmen', '/services'],
    ['/craftsmen/residential-7', '/services'],
    ['/used-items', '/used'],
    ['/used-items/residential-2', '/used'],
    ['/places/residential-4', '/places'],
  ])('%s → %s', (from, to) => {
    expect(sitePathOf(from)).toBe(to);
  });

  it('leaves the site’s own pages and the screens it has as they are', () => {
    for (const path of [
      `/places/${id}`,
      `/real-estate/${id}`,
      `/bookings/${id}`,
      `/urgent/${id}`,
      `/requests/${id}`,
      '/requests/new',
      '/me/provider',
      '/me/provider/urgent',
      '/places',
    ]) {
      expect(sitePathOf(path)).toBe(path);
    }
  });

  it('does not take an id for a district, or a word for an id', () => {
    expect(sitePathOf('/p/not-an-id')).toBe('/p/not-an-id');
    expect(sitePathOf(`/used-items/${id}`)).toBe(`/used/${id}`);
    // A word that is no district stays a "not found" of the site's own page.
    expect(sitePathOf('/places/nope')).toBe('/places/nope');
    expect(sitePathOf('/places/12-34')).toBe('/places/12-34');
  });

  it('gives Next.js permanent redirects', () => {
    const redirects = siteRedirects();

    expect(redirects.every((rule) => rule.permanent)).toBe(true);
    expect(redirects).toContainEqual(
      expect.objectContaining({
        source: expect.stringMatching(/^\/p\/:id\(/) as unknown,
        destination: '/real-estate/:id',
      }),
    );
  });
});
