import { describe, expect, it } from 'vitest';

import { ReportLimiter, fromThisSite, parseErrorReport } from './error-report';

describe('a browser error report', () => {
  it('takes a message, a stack, the page path and what kind it was', () => {
    expect(
      parseErrorReport(
        JSON.stringify({ kind: 'error', message: 'x is undefined', stack: 'at a (b.js:1:2)', path: '/requests/1' }),
      ),
    ).toEqual({ kind: 'error', message: 'x is undefined', stack: 'at a (b.js:1:2)', path: '/requests/1' });
  });

  it('refuses anything else, too long, or not JSON', () => {
    expect(parseErrorReport('nope')).toBeNull();
    expect(parseErrorReport(JSON.stringify({ kind: 'error', message: '', path: '/' }))).toBeNull();
    expect(parseErrorReport(JSON.stringify({ kind: 'other', message: 'x', path: '/' }))).toBeNull();
    expect(parseErrorReport(JSON.stringify({ kind: 'error', message: 'x', path: 'https://elsewhere/' }))).toBeNull();
    expect(parseErrorReport(JSON.stringify({ kind: 'error', message: 'x'.repeat(2001), path: '/' }))).toBeNull();
    expect(parseErrorReport('x'.repeat(20_000))).toBeNull();
  });

  it('keeps the path without its query', () => {
    expect(
      parseErrorReport(JSON.stringify({ kind: 'rejection', message: 'x', path: '/search?q=01012345678' }))?.path,
    ).toBe('/search');
  });
});

describe('who may report', () => {
  const site = 'https://awez.example';

  it('is a page of this site', () => {
    expect(fromThisSite(new Headers({ origin: 'https://awez.example' }), site)).toBe(true);
    expect(fromThisSite(new Headers({ 'sec-fetch-site': 'same-origin' }), site)).toBe(true);
    expect(fromThisSite(new Headers({ origin: 'https://elsewhere.example' }), site)).toBe(false);
    expect(fromThisSite(new Headers({ 'sec-fetch-site': 'cross-site' }), site)).toBe(false);
    expect(fromThisSite(new Headers(), site)).toBe(false);
  });

  it('a few times a minute each', () => {
    const limiter = new ReportLimiter(3, 60_000);

    expect([1, 2, 3, 4].map(() => limiter.allows('a', 0))).toEqual([true, true, true, false]);
    expect(limiter.allows('b', 0)).toBe(true);
    expect(limiter.allows('a', 60_001)).toBe(true);
  });
});
