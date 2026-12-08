import { describe, expect, it } from 'vitest';

import { contentSecurityPolicy, securityHeaders, transportSecurity } from './security-headers';

const base = {
  nonce: 'bm9uY2U=',
  siteUrl: 'https://awez.example',
  apiUrl: 'https://api.awez.example',
  mediaOrigins: ['https://media.awez.example'],
  mapStyleUrl: 'https://tiles.openfreemap.org/styles/liberty',
  development: false,
};

function directives(policy: string): Map<string, string[]> {
  return new Map(
    policy
      .split(';')
      .map((part) => part.trim().split(/\s+/))
      .filter((parts) => parts[0] !== '')
      .map(([name = '', ...values]) => [name, values]),
  );
}

describe('the content security policy', () => {
  it('runs only our scripts, those carrying the nonce, and what they load', () => {
    const policy = directives(contentSecurityPolicy(base));

    expect(policy.get('script-src')).toEqual(["'self'", "'nonce-bm9uY2U='", "'strict-dynamic'"]);
    expect(policy.get('object-src')).toEqual(["'none'"]);
    expect(policy.get('base-uri')).toEqual(["'self'"]);
    expect(policy.get('form-action')).toEqual(["'self'"]);
    expect(policy.get('frame-ancestors')).toEqual(["'none'"]);
    expect(policy.get('default-src')).toEqual(["'self'"]);
  });

  it('lets development evaluate code, and production never', () => {
    expect(contentSecurityPolicy(base)).not.toContain('unsafe-eval');
    expect(directives(contentSecurityPolicy({ ...base, development: true })).get('script-src')).toContain(
      "'unsafe-eval'",
    );
  });

  it('shows photos from the API and the media origins, and nowhere else', () => {
    expect(directives(contentSecurityPolicy(base)).get('img-src')).toEqual([
      "'self'",
      'data:',
      'blob:',
      'https://api.awez.example',
      'https://media.awez.example',
    ]);
  });

  it('talks to Google sign-in, Firebase and the map tiles only', () => {
    const policy = directives(contentSecurityPolicy(base));

    expect(policy.get('connect-src')).toEqual([
      "'self'",
      'https://accounts.google.com/gsi/',
      'https://firebaseinstallations.googleapis.com',
      'https://fcmregistrations.googleapis.com',
      'https://tiles.openfreemap.org',
    ]);
    expect(policy.get('frame-src')).toEqual(['https://accounts.google.com/gsi/']);
    expect(policy.get('worker-src')).toEqual(["'self'", 'blob:']);
    expect(policy.get('style-src')).toEqual(["'self'", "'unsafe-inline'", 'https://accounts.google.com/gsi/style']);
  });

  it('follows the map to another tile provider', () => {
    expect(
      directives(contentSecurityPolicy({ ...base, mapStyleUrl: 'https://maps.example/style.json' })).get('connect-src'),
    ).toContain('https://maps.example');
  });

  it('upgrades insecure requests only on an https site', () => {
    expect(directives(contentSecurityPolicy(base)).has('upgrade-insecure-requests')).toBe(true);
    expect(
      directives(contentSecurityPolicy({ ...base, siteUrl: 'http://localhost:3021' })).has('upgrade-insecure-requests'),
    ).toBe(false);
  });
});

describe('the other headers', () => {
  it('asks for https for two years, only on an https site', () => {
    expect(transportSecurity('https://awez.example')).toBe('max-age=63072000; includeSubDomains');
    expect(transportSecurity('http://localhost:3021')).toBeNull();
  });

  it('closes what the site does not use, on every response', () => {
    const headers = Object.fromEntries(securityHeaders.map(({ key, value }) => [key, value]));

    expect(headers).toEqual({
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'X-Frame-Options': 'DENY',
      'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
      'Permissions-Policy':
        'geolocation=(self), camera=(), microphone=(), payment=(), usb=(), serial=(), bluetooth=(), browsing-topics=()',
    });
  });
});
