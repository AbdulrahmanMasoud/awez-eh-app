import { describe, expect, it } from 'vitest';

import { formatPhone, normalizeEgyptianMobile } from './phone';

describe('normalizeEgyptianMobile', () => {
  it.each([
    ['01012345678', '01012345678'],
    ['+201112345678', '01112345678'],
    ['00201212345678', '01212345678'],
    ['201512345678', '01512345678'],
    [' 010 1234-5678 ', '01012345678'],
    ['٠١٠١٢٣٤٥٦٧٨', '01012345678'],
    ['۰۱۰۱۲۳۴۵۶۷۸', '01012345678'],
  ])('reads %s as %s', (input, expected) => {
    expect(normalizeEgyptianMobile(input)).toBe(expected);
  });

  it.each(['', '0101234567', '010123456789', '01312345678', '0482601234', 'abc', '+441012345678'])(
    'refuses %s',
    (input) => {
      expect(normalizeEgyptianMobile(input)).toBeNull();
    },
  );
});

describe('formatPhone', () => {
  it('shows the API’s international form the way residents write it', () => {
    expect(formatPhone('+201012345678')).toBe('010 1234 5678');
  });

  it('leaves what it cannot read as it is', () => {
    expect(formatPhone('+442071234567')).toBe('+442071234567');
  });
});
