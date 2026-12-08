import type { AppNotification } from '@awez/api';

import { myVisit } from './booking-fixtures.ts';
import { myRequest } from './request-fixtures.ts';

/*
 * Notifications as `GET /me/notifications` answers them (W7): the newest first, each naming its
 * screen by the API's own path.
 */

export const offerArrived = {
  id: '9d5f1c3e-8a52-4a8e-9b6e-5d2a7c1e4f11',
  type: 'request_answered',
  group: 'requests',
  title: 'رد جديد على طلبك',
  body: 'فيه رد جديد على طلبك بتاع السباك.',
  route: `/requests/${myRequest.id}`,
  data: { subject_id: myRequest.id },
  read_at: null,
  created_at: '2026-12-08T09:40:00Z',
} satisfies AppNotification;

export const bookingConfirmed = {
  id: '9d5f1c3e-8a52-4a8e-9b6e-5d2a7c1e4f12',
  type: 'booking_confirmed',
  group: 'bookings',
  title: 'الحجز اتأكد',
  body: 'حجزك على «أحمد السباك» اتأكد.',
  route: `/bookings/${myVisit.id}`,
  data: { booking_id: myVisit.id, subject_id: myVisit.id },
  read_at: null,
  created_at: '2026-12-08T08:05:00Z',
} satisfies AppNotification;

export const reviewReceived = {
  id: '9d5f1c3e-8a52-4a8e-9b6e-5d2a7c1e4f13',
  type: 'review_received',
  group: 'reviews',
  title: 'تقييم جديد',
  body: 'سارة قيّمت شغلك 5 نجوم.',
  route: '/providers/019ac5a0-2222-7a77-8b88-2c99d00e1f04/reviews',
  data: { subject_id: '019ac5a0-2222-7a77-8b88-2c99d00e1f04' },
  read_at: '2026-12-06T12:00:00Z',
  created_at: '2026-12-06T11:00:00Z',
} satisfies AppNotification;

export const listingApproved = {
  id: '9d5f1c3e-8a52-4a8e-9b6e-5d2a7c1e4f14',
  type: 'listing_approved',
  group: 'listings',
  title: 'إعلانك اتنشر',
  body: '«شقة 120 متر في الحي التاني» بقت ظاهرة للناس.',
  route: '/properties/019ac5a0-3333-7a77-8b88-2c99d00e1f04',
  data: { subject_id: '019ac5a0-3333-7a77-8b88-2c99d00e1f04' },
  read_at: '2026-12-01T10:00:00Z',
  created_at: '2026-12-01T09:00:00Z',
} satisfies AppNotification;

/** One more page, behind the first page's cursor. */
export const olderNotice = {
  id: '9d5f1c3e-8a52-4a8e-9b6e-5d2a7c1e4f15',
  type: 'phone_confirmed',
  group: 'account',
  title: 'رقمك اتأكد',
  body: 'رقم موبايلك اتأكد على حسابك.',
  route: '/me',
  data: { subject_id: '019ac5a0-4444-7a77-8b88-2c99d00e1f04' },
  read_at: '2026-11-20T10:00:00Z',
  created_at: '2026-11-20T09:00:00Z',
} satisfies AppNotification;
