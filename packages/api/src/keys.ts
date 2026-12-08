/**
 * The cache's keys, in one place, so a mutation can name exactly what it makes stale. A key
 * starts with its endpoint group; parameters come last.
 */
export const queryKeys = {
  appConfig: () => ['app', 'config'] as const,
  me: () => ['me'] as const,
  notificationPreferences: () => ['me', 'notification-preferences'] as const,
  notifications: () => ['me', 'notifications'] as const,
  districts: () => ['districts'] as const,
  options: (area: string) => ['options', area] as const,
  myListings: (kind: string) => ['me', 'listings', kind] as const,
  myListing: (kind: string, id: string) => ['me', 'listing', kind, id] as const,
  myProvider: () => ['me', 'provider'] as const,
  placeItems: (placeId: string) => ['me', 'place', placeId, 'items'] as const,
  placeOffers: (placeId: string) => ['me', 'place', placeId, 'offers'] as const,
  requests: () => ['requests'] as const,
  requestList: (kind: string, filters: Readonly<Record<string, string | undefined>> = {}) =>
    ['requests', 'list', kind, filters] as const,
  request: (id: string) => ['requests', 'one', id] as const,
  bookings: () => ['bookings'] as const,
  bookingList: (kind: string) => ['bookings', 'list', kind] as const,
  booking: (id: string) => ['bookings', 'one', id] as const,
  urgent: (id: string) => ['bookings', 'urgent', id] as const,
  urgentJobs: () => ['me', 'provider', 'urgent'] as const,
  urgentStats: () => ['me', 'provider', 'urgent-stats'] as const,
  providerReviews: (providerId: string) => ['reviews', providerId] as const,
} as const;
