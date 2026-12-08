/**
 * The typed client, its error and its types: plain TypeScript, for a server as much as a screen.
 * The React hooks are `@awez/api/react`, so a server-drawn page does not ship them.
 */
export { type ApiClient, type ApiClientOptions, createApiClient, dataOf } from './client';
export { ApiError, type FieldErrors, clientErrorCodes, isApiError } from './error';
export { queryKeys } from './keys';
export type { components, operations, paths } from './schema';
export type {
  Account,
  AppConfig,
  BodyOf,
  DataOf,
  District,
  NotificationGroups,
  NotificationPreferences,
  PhoneConfirmationStart,
  ProfileChange,
} from './types';
