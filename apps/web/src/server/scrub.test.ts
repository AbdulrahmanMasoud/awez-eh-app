import { describe, expect, it } from 'vitest';

import { scrubEvent, scrubText } from './scrub';

describe('scrubbing a text', () => {
  it('hides phone numbers in their usual forms', () => {
    expect(scrubText('call 01012345678 or +201012345678 or 010 1234 5678 or 0020-10-1234-5678')).toBe(
      'call [phone] or [phone] or [phone] or [phone]',
    );
  });

  it('hides e-mail addresses, including a fake sign-in', () => {
    expect(scrubText('signed in as fake:mona@example.com, wrote to a.b+c@mail.co')).toBe(
      'signed in as fake:[email], wrote to [email]',
    );
  });

  it('hides tokens and codes', () => {
    expect(scrubText('Bearer 12|AbCdEf1234567890abcdef1234567890')).toBe('Bearer [token]');
    expect(scrubText('token=0123456789abcdef0123456789abcdef&x=1')).toBe('token=[token]&x=1');
    expect(scrubText('the code 482913 was wrong')).toBe('the code [number] was wrong');
  });

  it('leaves what is not personal alone', () => {
    expect(scrubText('TypeError: x is undefined at page-8190e39d3a02e86c.js:2:1450')).toBe(
      'TypeError: x is undefined at page-8190e39d3a02e86c.js:2:1450',
    );
  });
});

describe('scrubbing an event before it is sent', () => {
  it('keeps no user, cookie, header but the browser, query string, body or breadcrumb', () => {
    const event = scrubEvent({
      event_id: '0123456789abcdef0123456789abcdef',
      message: 'failed for 01012345678',
      user: { id: '1', email: 'mona@example.com', ip_address: '1.2.3.4' },
      request: {
        url: 'https://awez.example/requests/1?phone=01012345678',
        query_string: 'phone=01012345678',
        cookies: { awez_session: 'secret' },
        headers: { 'user-agent': 'Chrome', cookie: 'awez_session=secret', authorization: 'Bearer x' },
        data: { phone: '01012345678' },
      },
      breadcrumbs: [{ message: 'typed 01012345678' }],
      exception: {
        values: [{ type: 'Error', value: 'no account for mona@example.com', stacktrace: { frames: [] } }],
      },
      extra: { note: 'code 123456', nested: { phone: '+201012345678' } },
    });

    expect(event).toEqual({
      event_id: '0123456789abcdef0123456789abcdef',
      message: 'failed for [phone]',
      request: { url: 'https://awez.example/requests/1', headers: { 'user-agent': 'Chrome' } },
      exception: { values: [{ type: 'Error', value: 'no account for [email]', stacktrace: { frames: [] } }] },
      extra: { note: 'code [number]', nested: { phone: '[phone]' } },
    });
  });
});
