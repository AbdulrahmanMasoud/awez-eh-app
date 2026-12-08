import type { Booking, MyProvider, Review, UrgentJob, UrgentOffer, UrgentRequest, UrgentStats } from '@awez/api';

import { brokeredProperty, provider, servicesOptions } from './browse-fixtures.ts';
import { newProvider } from './publish-fixtures.ts';
import { asker, me } from './request-fixtures.ts';

/**
 * Bookings for tests (W6): the account's visit to a craftsman, its viewing of a brokered
 * property the platform runs, a finished visit waiting for its rating, and a visit asked of the
 * account's own craftsman profile. Fields the API sends as `null` are left out where the generated
 * types say they are always there (DECISIONS 46).
 */

export const craftsman = {
  id: provider.user_id,
  name: 'ياسمين عبد الرحمن',
  avatar_url: null,
  member_since: '2026-09-01',
  has_confirmed_phone: true,
};

/** What the API names as the other side of a viewing it runs: the platform, never the owner. */
export const platform = {
  is_platform: true,
  id: '',
  name: 'عاوز إيه',
  avatar_url: null,
  member_since: '2026-01-01',
  has_confirmed_phone: true,
};

const plumber = { id: servicesOptions.trades[0]?.id ?? '', name: servicesOptions.trades[0]?.name_ar ?? '' };

/** The first step of every booking: the resident asked. */
const asked = {
  kind: 'status',
  from_status: null,
  to_status: 'requested',
  by: 'resident',
  note: null,
  old_scheduled_at: null,
  new_scheduled_at: null,
  at: '2026-12-08T09:00:00Z',
};

export const myVisit = {
  id: '01a21316-9b00-7000-8000-00000000b001',
  kind: 'service_visit',
  status: 'confirmed',
  scheduled_at: '2026-12-12T13:00:00Z',
  role: 'resident',
  subject: { type: 'provider', id: provider.id, title: provider.display_name },
  resident: me,
  counterpart: { is_platform: false, ...craftsman },
  note: 'تسريب في حوض المطبخ.',
  estimated_price: { amount: '350.00', currency: 'EGP' },
  is_urgent: false,
  request_reply_id: null,
  address: { note: 'عمارة 12، الدور التالت، شقة 5', location: { lat: 30.3705, lng: 30.5085, exact: true } },
  address_hidden: false,
  allowed_actions: ['cancel', 'reschedule'],
  can_review: false,
  created_at: '2026-12-08T09:00:00Z',
  timeline: [
    asked,
    {
      kind: 'status',
      from_status: 'requested',
      to_status: 'confirmed',
      by: 'counterpart',
      note: null,
      old_scheduled_at: null,
      new_scheduled_at: null,
      at: '2026-12-08T09:20:00Z',
    },
  ],
} satisfies NonNullable<Booking>;

/** A booking with no price and no address: a viewing, or a visit not confirmed yet. */
const { address: _address, estimated_price: _price, ...unplaced } = myVisit;

export const myViewing = {
  ...unplaced,
  id: '01a21316-9b00-7000-8000-00000000b002',
  kind: 'property_viewing',
  status: 'requested',
  scheduled_at: '2026-12-13T08:00:00Z',
  subject: { type: 'property', id: brokeredProperty.id, title: brokeredProperty.title },
  counterpart: platform,
  note: 'عايز أشوف الشقة الصبح.',
  allowed_actions: ['cancel', 'reschedule'],
  timeline: [asked],
} satisfies NonNullable<Booking>;

export const doneVisit = {
  ...myVisit,
  id: '01a21316-9b00-7000-8000-00000000b003',
  status: 'completed',
  scheduled_at: '2026-12-05T10:00:00Z',
  allowed_actions: [] as string[],
  can_review: true,
  timeline: [
    ...myVisit.timeline,
    {
      kind: 'status',
      from_status: 'confirmed',
      to_status: 'completed',
      by: 'counterpart',
      note: null,
      old_scheduled_at: null,
      new_scheduled_at: null,
      at: '2026-12-05T12:00:00Z',
    },
  ],
} satisfies NonNullable<Booking>;

export const incomingVisit = {
  ...unplaced,
  id: '01a21316-9b00-7000-8000-00000000b004',
  status: 'requested',
  role: 'counterpart',
  scheduled_at: '2026-12-14T15:00:00Z',
  resident: asker,
  counterpart: { is_platform: false, ...me },
  note: 'محتاج أغيّر خلاط الحمام.',
  // Until it is confirmed the craftsman does not see where: the API sends no address.
  address_hidden: true,
  allowed_actions: ['confirm', 'decline'],
  timeline: [asked],
} satisfies NonNullable<Booking>;

export type MockBooking = typeof myVisit | typeof myViewing | typeof doneVisit | typeof incomingVisit;

/** The account's craftsman profile, published, with craftsman mode off. */
export const publishedProvider = {
  ...newProvider,
  display_name: 'الأسطى حسن للسباكة',
  status: 'published',
  published_at: '2026-12-01T09:00:00Z',
  verified: true,
  allowed_actions: ['pause', 'archive'],
  availability: { available: false, until: null },
} satisfies MyProvider;

export const urgentId = '01a21316-9b00-7000-8000-00000000c001';

export const urgentOffer = {
  provider: {
    id: provider.id,
    display_name: provider.display_name,
    verified: true,
    rating: { average: '4.8', count: 12 },
    jobs_done: 34,
    badges: ['verified', 'quick_reply'],
  },
  eta_minutes: 20,
  price: { amount: '200.00', currency: 'EGP' },
  distance_m: 1200,
  offered_at: '2026-12-08T10:02:00Z',
} satisfies UrgentOffer;

export const searchingUrgent = {
  id: urgentId,
  stage: 'searching',
  status: 'requested',
  trade: plumber,
  note: 'الحوض بيسرّب مية.',
  address: { note: 'عمارة 12', location: { lat: 30.3705, lng: 30.5085, exact: true } },
  photos: [],
  round: 1,
  max_rounds: 3,
  asked: 4,
  offers: [],
  accepted_provider_id: null,
  expires_at: '2026-12-08T10:30:00Z',
  allowed_actions: ['cancel'],
} satisfies NonNullable<UrgentRequest>;

export const urgentJob = {
  booking_id: '01a21316-9b00-7000-8000-00000000c002',
  state: 'waiting',
  trade: plumber,
  note: 'كهربا البيت فاصلة.',
  photos: [],
  area: { lat: 30.37, lng: 30.51, exact: false },
  distance_m: 1800,
  round: 1,
  asked_at: '2026-12-08T10:00:00Z',
  answer_until: '2099-12-08T10:02:00Z',
  allowed_actions: ['offer', 'decline'],
} satisfies UrgentJob;

export const urgentStats = {
  received: 12,
  answered: 9,
  offered: 7,
  accepted: 4,
  average_answer_seconds: 42,
} satisfies UrgentStats;

export const reviewWithoutReply = {
  id: '01a21316-9b00-7000-8000-00000000d001',
  provider_id: newProvider.id,
  rating: 5,
  comment: 'شغل نضيف وجه في ميعاده.',
  reviewer: { name: 'منى إبراهيم' },
  edited: false,
  created_at: '2026-12-06T12:00:00Z',
  can_reply: true,
} satisfies Review;

export const reviewWithReply = {
  ...reviewWithoutReply,
  id: '01a21316-9b00-7000-8000-00000000d002',
  rating: 4,
  comment: 'كويس بس اتأخر شوية.',
  reviewer: { name: 'أحمد سامي' },
  reply: { body: 'آسف على التأخير، شكرًا ليك.', at: '2026-12-07T09:00:00Z' },
  can_reply: false,
} satisfies Review;
