import { describe, expect, it } from 'vitest';

import { afterSignIn, safeNext, withNext } from './next-path';

describe('safeNext', () => {
  it.each(['/me', '/me/profile', '/real-estate/123?tab=map'])('keeps %s', (path) => {
    expect(safeNext(path)).toBe(path);
  });

  it.each([
    'https://evil.example',
    '//evil.example',
    '/\\evil.example',
    'me',
    '',
    '/api/auth/sign-out',
    '/ok\nSet-Cookie: x',
    null,
    undefined,
  ])('refuses %s', (path) => {
    expect(safeNext(path)).toBeNull();
  });

  it('refuses a repeated parameter', () => {
    expect(safeNext(['/me', '/x'])).toBeNull();
  });
});

describe('afterSignIn', () => {
  it('shows a new account the onboarding, keeping where it came from', () => {
    expect(afterSignIn({ created: true, needs_phone: true }, '/add')).toBe('/welcome?next=%2Fadd');
  });

  it('offers the phone confirmation to an account without one', () => {
    expect(afterSignIn({ needs_phone: true }, null)).toBe('/me/phone');
  });

  it('goes back, or to the account', () => {
    expect(afterSignIn({ needs_phone: false }, '/add')).toBe('/add');
    expect(afterSignIn({ needs_phone: false }, null)).toBe('/me');
    expect(withNext('/me/phone', null)).toBe('/me/phone');
  });
});
