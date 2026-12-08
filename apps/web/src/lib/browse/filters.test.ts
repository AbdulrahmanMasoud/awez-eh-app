import { describe, expect, it } from 'vitest';

import { listHref, listState } from './filters';

describe('listState', () => {
  it('reads the filters of a list the way the API takes them', () => {
    const state = listState('real-estate', {
      purpose: 'rent',
      type: 'apartment',
      district_id: ['d1', 'd2'],
      bedrooms_min: '2',
      furnished: '1',
      q: '  شقة  ',
      sort: 'price_asc',
      unknown: 'x',
    });

    expect(state.query).toEqual({
      purpose: 'rent',
      type: ['apartment'],
      district_id: ['d1'],
      bedrooms_min: 2,
      furnished: 'true',
      q: 'شقة',
      sort: 'price_asc',
    });
    expect(state.values).toEqual({
      purpose: 'rent',
      type: 'apartment',
      district_id: 'd1',
      bedrooms_min: '2',
      furnished: 'true',
      q: 'شقة',
      sort: 'price_asc',
    });
    expect(state.filtered).toBe(true);
    expect(state.view).toBe('list');
  });

  it('takes nothing of another area and drops what is not a number', () => {
    const state = listState('places', { purpose: 'rent', open_now: 'true', area_min: 'abc' });

    expect(state.query).toEqual({ open_now: 'true' });
  });

  it('orders by a position only when it has both halves, rounded to about 100 m', () => {
    const near = listState('used', { lat: '30.3712247', lng: '30.5255372', sort: 'nearest' });

    expect(near.near).toBe(true);
    expect(near.query).toEqual({ lat: 30.371, lng: 30.526, sort: 'nearest' });
    expect(near.filtered).toBe(false);

    const half = listState('used', { lat: '30.37', sort: 'nearest' });

    expect(half.near).toBe(false);
    expect(half.query).toEqual({});
  });

  it('refuses a position off the globe', () => {
    expect(listState('places', { lat: '120', lng: '30' }).near).toBe(false);
  });

  it('knows the map view', () => {
    expect(listState('places', { view: 'map' }).view).toBe('map');
  });
});

describe('listHref', () => {
  it('changes a value and starts again from the first page', () => {
    expect(listHref('/used', { category: 'furniture', cursor: 'abc' }, { sort: 'newest' })).toBe(
      '/used?category=furniture&sort=newest',
    );
  });

  it('removes a value, and the question mark with the last one', () => {
    expect(listHref('/used', { category: 'furniture' }, { category: undefined })).toBe('/used');
  });

  it('keeps a cursor when it is the change', () => {
    expect(listHref('/used', { q: 'a b' }, { cursor: 'next' })).toBe('/used?q=a+b&cursor=next');
  });
});
