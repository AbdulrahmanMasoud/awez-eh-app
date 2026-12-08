import { describe, expect, it } from 'vitest';

import { bookingTabOf, bookingsPath } from './tabs';

describe('the bookings tabs', () => {
  it('reads the tab from the address, the account own bookings by default', () => {
    expect(bookingTabOf('incoming')).toBe('incoming');
    expect(bookingTabOf(['incoming', 'mine'])).toBe('incoming');
    expect(bookingTabOf('other')).toBe('mine');
    expect(bookingTabOf(undefined)).toBe('mine');
  });

  it('writes the address of a tab', () => {
    expect(bookingsPath('mine')).toBe('/bookings');
    expect(bookingsPath('incoming')).toBe('/bookings?tab=incoming');
  });
});
