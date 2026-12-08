import { describe, expect, it } from 'vitest';

import { openFiltersOf, requestTabOf, requestsPath } from './tabs';

describe('the tabs of the requests', () => {
  it('reads a known tab and falls back to the feed', () => {
    expect(requestTabOf('mine')).toBe('mine');
    expect(requestTabOf(['replied', 'mine'])).toBe('replied');
    expect(requestTabOf('everything')).toBe('open');
    expect(requestTabOf(undefined)).toBe('open');
  });

  it("keeps only the feed's own areas, and a search of 100 characters", () => {
    expect(openFiltersOf({ area: 'services', district: 'd1', q: '  ' })).toEqual({
      area: undefined,
      district_id: 'd1',
      q: undefined,
    });
    expect(openFiltersOf({ area: 'other', q: 'ا'.repeat(120) }).q).toHaveLength(100);
  });

  it("writes the feed's filters into its address only", () => {
    expect(requestsPath('open', { area: 'marketplace', district_id: 'd1', q: 'غسالة' })).toBe(
      '/requests?tab=open&area=marketplace&district=d1&q=%D8%BA%D8%B3%D8%A7%D9%84%D8%A9',
    );
    expect(requestsPath('mine', { area: 'other' })).toBe('/requests?tab=mine');
  });
});
