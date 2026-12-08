/**
 * The typed client, its error and its types: plain TypeScript, for a server as much as a screen.
 * The React hooks are `@awez/api/react`, so a server-drawn page does not ship them.
 */
export { type ApiClient, type ApiClientOptions, bodyOf, createApiClient, dataOf, serializeQuery } from './client';
export { ApiError, type FieldErrors, clientErrorCodes, isApiError } from './error';
export { queryKeys } from './keys';
export type { components, operations, paths } from './schema';
export type {
  Account,
  Block,
  Contact,
  Favorite,
  FavoriteType,
  MarketplaceOptions,
  Photo,
  Place,
  PlacePage,
  PlaceQuery,
  PlacesOptions,
  Property,
  PropertyQuery,
  Provider,
  ProviderQuery,
  QueryOf,
  RealEstateOptions,
  ReportBody,
  Review,
  SearchResults,
  ServicesOptions,
  ShareData,
  Suggestion,
  UsedItem,
  UsedItemQuery,
  ViewingBody,
  AppConfig,
  BodyOf,
  DataOf,
  District,
  NotificationGroups,
  NotificationPreferences,
  PhoneConfirmationStart,
  ProfileChange,
} from './types';
