import type { RequestReply, ServiceRequest } from '@awez/api';

import { servicesOptions } from './browse-fixtures.ts';
import { account, districts } from './fixtures.ts';

/**
 * Fields the API sends as `null` are left out: the generated types say they are always there
 * (DECISIONS 46).
 *
 * Requests for tests: the account's own (with a reply), one matched to it, and the open feed's.
 * Shaped by the generated types: a request's page carries the owner's fields or a reader's.
 */
type Request = NonNullable<ServiceRequest>;

const plumber = { id: servicesOptions.trades[0]?.id ?? '', name: servicesOptions.trades[0]?.name_ar ?? '' };
const second = { id: districts[1]?.id ?? '', name: districts[1]?.name_ar ?? '' };
const seventh = { id: districts[2]?.id ?? '', name: districts[2]?.name_ar ?? '' };

export const asker = {
  id: '01a21316-9a00-7000-8000-00000000a001',
  name: 'منى إبراهيم',
  avatar_url: null,
  member_since: '2026-11-20',
  has_confirmed_phone: true,
};

export const me = {
  id: account.id,
  name: account.name,
  avatar_url: null,
  member_since: '2026-10-01',
  has_confirmed_phone: true,
};

const media = {
  id: '01a21316-9a00-7000-8000-00000000f001',
  thumb_url: 'http://localhost:8099/media/thumb.png',
  large_url: 'http://localhost:8099/media/large.png',
  width: 1600,
  height: 1200,
  processing: false,
};

export const replyToMine = {
  id: '01a21316-9a00-7000-8000-00000000b001',
  request_id: '01a21316-9a00-7000-8000-00000000c001',
  body: 'أقدر أجيلك خلال ساعة، والمعاينة مجانًا.',
  offered_price: { amount: '350.00', currency: 'EGP' },
  mine: false,
  hidden: false,
  replier: {
    id: '01a21316-9a00-7000-8000-00000000a002',
    name: 'الأسطى محمود',
    avatar_url: null,
    member_since: '2026-11-21',
    has_confirmed_phone: true,
    provider: { id: '01a21316-9a00-7000-8000-00000000d001', display_name: 'الأسطى محمود للسباكة', verified: true },
  },
  created_at: '2026-12-08T09:20:00Z',
  updated_at: '2026-12-08T09:20:00Z',
} satisfies RequestReply;

/** The account's own craftsman request, open, with one reply. */
export const myRequest = {
  id: '01a21316-9a00-7000-8000-00000000c001',
  area: 'services',
  trade: plumber,
  body: 'محتاج سباك ضروري النهاردة، فيه تسريب في الحمام.',
  budget: { amount: '500.00', currency: 'EGP' },
  district: second,
  location: { lat: 30.370512, lng: 30.508531, exact: true },
  status: 'open',
  expires_at: '2026-12-15T09:00:00Z',
  photos: [],
  requester: me,
  mine: true,
  created_at: '2026-12-08T09:00:00Z',
  replies_count: 1,
  views_count: 3,
  closed_at: null,
  hidden: false,
  allowed_actions: ['close'],
  replies: [replyToMine],
} satisfies Request;

/** A used-item request of the open feed, nobody's reply yet. */
export const feedRequest = {
  id: '01a21316-9a00-7000-8000-00000000c002',
  area: 'marketplace',
  body: 'عاوز غسالة مستعملة 7 كيلو بحالة كويسة.',
  budget: { amount: '4000.00', currency: 'EGP' },
  district: seventh,
  location: { lat: 30.37, lng: 30.51, exact: false },
  status: 'open',
  expires_at: '2026-12-15T09:00:00Z',
  photos: [media],
  requester: asker,
  mine: false,
  created_at: '2026-12-08T08:00:00Z',
} satisfies Request;

/** A craftsman request matched to this account: new, not answered. */
export const matchedRequest = {
  ...feedRequest,
  id: '01a21316-9a00-7000-8000-00000000c003',
  area: 'services',
  trade: plumber,
  body: 'محتاج سباك يغير خلاط المطبخ.',
  photos: [],
  matched_at: '2026-12-08T08:01:00Z',
  new: true,
};

/** An "other" request of the feed that is already closed. */
export const closedRequest = {
  ...feedRequest,
  id: '01a21316-9a00-7000-8000-00000000c004',
  area: 'other',
  body: 'حد يعرف مكان بيصلح ساعات قديمة؟',
  photos: [],
  status: 'closed',
  my_reply: {
    ...replyToMine,
    id: '01a21316-9a00-7000-8000-00000000b004',
    request_id: '01a21316-9a00-7000-8000-00000000c004',
    body: 'فيه محل في السوق التجاري بيصلحها.',
    mine: true,
  },
} satisfies Request;
