/**
 * The cache's keys, in one place, so a mutation can name exactly what it makes stale. A key
 * starts with its endpoint group; parameters come last.
 */
export const queryKeys = {
  appConfig: () => ['app', 'config'] as const,
  me: () => ['me'] as const,
  notificationPreferences: () => ['me', 'notification-preferences'] as const,
  districts: () => ['districts'] as const,
} as const;
