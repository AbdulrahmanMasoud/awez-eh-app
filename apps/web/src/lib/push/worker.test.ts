import { describe, expect, it } from 'vitest';

import { notificationOf, targetOf } from './worker';

const id = '019ac5a0-66ff-7a77-8b88-2c99d00e1f04';

describe('a push in the service worker', () => {
  it('shows the title and body, and remembers the screen on this site and the notification', () => {
    expect(
      notificationOf({
        notification: { title: 'الحجز اتأكد', body: 'حجزك على «أحمد السباك» اتأكد.' },
        data: { kind: 'booking_confirmed', id, route: `/providers/${id}`, notification_id: 'n-1' },
      }),
    ).toEqual({
      title: 'الحجز اتأكد',
      options: {
        body: 'حجزك على «أحمد السباك» اتأكد.',
        tag: 'n-1',
        icon: '/icons/icon-192.png',
        badge: '/icons/favicon-48.png',
        data: { url: `/services/${id}`, id: 'n-1' },
      },
    });
  });

  it('goes to the notifications when the route is missing or not a path here', () => {
    expect(notificationOf({ notification: { title: 'تنبيه' } })?.options.data).toEqual({
      url: '/notifications',
      id: null,
    });
    expect(
      notificationOf({ notification: { title: 'تنبيه' }, data: { route: 'https://elsewhere.example/x' } })?.options.data
        .url,
    ).toBe('/notifications');
    expect(
      notificationOf({ notification: { title: 'تنبيه' }, data: { route: '//elsewhere.example' } })?.options.data.url,
    ).toBe('/notifications');
  });

  it('shows nothing for a payload without a title', () => {
    expect(notificationOf(null)).toBeNull();
    expect(notificationOf({ data: { route: '/me' } })).toBeNull();
    expect(notificationOf('not json')).toBeNull();
  });

  it('reads what a tapped notification remembered, keeping to this site', () => {
    expect(targetOf({ url: `/bookings/${id}`, id: 'n-2' })).toEqual({ url: `/bookings/${id}`, id: 'n-2' });
    expect(targetOf({ url: '//elsewhere.example', id: 3 })).toEqual({ url: '/notifications', id: null });
    expect(targetOf({ url: '/\\elsewhere.example' })).toEqual({ url: '/notifications', id: null });
    expect(targetOf(undefined)).toEqual({ url: '/notifications', id: null });
  });
});
