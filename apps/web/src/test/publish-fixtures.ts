import type { MyPlace, MyProperty, MyProvider, MyUsedItem, PlaceClaim, PlacePage, Upload } from '@awez/api';

import { ownerProperty, placePage, usedItem } from './browse-fixtures.ts';

/**
 * The owner's side of publishing, for tests: listings in their statuses, with the moves the
 * API allows on each. Shaped by the generated types.
 */
export const myProperty = {
  ...ownerProperty,
  status: 'published',
  rejection_reason: null,
  changed_since_review: false,
  editable: true,
  allowed_actions: ['pause', 'mark_rented', 'archive'],
  created_at: '2026-10-11T15:00:00Z',
} satisfies MyProperty;

export const rejectedUsedItem = {
  ...usedItem,
  id: '01a21316-8e3e-7b60-ae61-ae7b09145aaa',
  title: 'غسالة توشيبا 7 كيلو',
  status: 'rejected',
  rejection_reason: 'الصور مش واضحة، صوّر الغسالة نفسها.',
  editable: true,
  allowed_actions: ['submit', 'archive'],
} satisfies MyUsedItem;

export const myPlace = {
  id: '01a21316-8b40-7c11-9d22-3e4f5a6b7c8d',
  name: 'مخبز الأمل',
  description: 'عيش بلدي وفينو طازة كل يوم.',
  category: { id: placePage.category.id, slug: 'bakeries', name: 'مخابز', icon: 'croissant' },
  district: { id: '01a21316-8a08-7e35-a43a-ee1978e3afcc', name: 'المنطقة السكنية الأولى' },
  address_note: 'جنب الصيدلية',
  location: { lat: 30.38, lng: 30.52, exact: true },
  phone: '+201000000077',
  delivers: false,
  photos: [],
  has_offers: false,
  claimable: false,
  published_at: null,
  status: 'pending_review',
  rejection_reason: null,
  changed_since_review: false,
  editable: true,
  allowed_actions: ['archive'],
  created_at: '2026-12-07T09:00:00Z',
} satisfies MyPlace;

/** A place nobody owns on the app yet: "this is my place" is offered. */
const { owner_id: _owner, ...unowned } = placePage;

export const claimablePlace = {
  ...unowned,
  id: '01a21316-8d3a-7062-97c8-c02e0635aaaa',
  name: 'صيدلية الشفاء',
  claimable: true,
} satisfies PlacePage;

export const claim = {
  id: '019ac3c1-33cc-7d44-8e55-1f66a77b8c9d',
  place: { id: claimablePlace.id, name: claimablePlace.name },
  note: 'أنا صاحب المكان ومعايا السجل التجاري.',
  status: 'pending',
  rejection_reason: null,
  created_at: '2026-12-06T09:00:00Z',
  decided_at: null,
} satisfies PlaceClaim;

export const newProvider = {
  id: '019ac3d0-1111-7a22-8b33-4c55d66e7f80',
  display_name: '',
  bio: '',
  trades: [],
  prices: [],
  service_radius_km: 5,
  years_experience: 0,
  is_available: true,
  verified: false,
  jobs_done: 0,
  avatar: null,
  work_photos: [],
  member_since: '2026-12-08',
  published_at: null,
  status: 'pending_review',
  rejection_reason: null,
  changed_since_review: false,
  editable: true,
  allowed_actions: ['archive'],
  created_at: '2026-12-08T09:00:00Z',
  verification: { status: 'unverified', rejection_reason: null, requested_at: null, decided_at: null },
} satisfies MyProvider;

export function uploadOf(id: string) {
  return {
    id,
    thumb_url: 'http://localhost:8099/media/thumb.png',
    large_url: 'http://localhost:8099/media/large.png',
    width: 1600,
    height: 1200,
    processing: false,
    expires_at: '2026-12-09T09:00:00Z',
  } satisfies Upload;
}
