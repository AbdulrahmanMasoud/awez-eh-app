import { describe, expect, it } from 'vitest';

import { formatBadge } from './digits';

describe('a badge’s count', () => {
  it('is nothing at zero, the number up to nine, and "9+" past it', () => {
    expect(formatBadge(0, 'ar')).toBeNull();
    expect(formatBadge(-1, 'en')).toBeNull();
    expect(formatBadge(3, 'ar')).toBe('3');
    expect(formatBadge(9, 'en')).toBe('9');
    expect(formatBadge(10, 'ar')).toBe('9+');
  });
});
