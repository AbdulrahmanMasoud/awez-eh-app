import type { operations } from './schema';

type JsonOf<Answer> = Answer extends { content: { 'application/json': infer Body } } ? Body : never;

type SuccessOf<Responses> = JsonOf<Responses[200 & keyof Responses]> | JsonOf<Responses[201 & keyof Responses]>;

/** The `data` of an operation's success answer (200 or 201), as the OpenAPI file gives it. Never written by hand. */
export type DataOf<Operation extends keyof operations> = operations[Operation] extends { responses: infer Responses }
  ? SuccessOf<Responses> extends infer Body
    ? Body extends { data?: infer Data }
      ? Data
      : never
    : never
  : never;

/** The JSON body an operation takes. */
export type BodyOf<Operation extends keyof operations> = operations[Operation] extends {
  requestBody?: { content: { 'application/json': infer Body } };
}
  ? Body
  : never;

export type AppConfig = DataOf<'getAppConfig'>;
export type Account = DataOf<'getMe'>;
export type ProfileChange = BodyOf<'patchMe'>;
/** What to do next to confirm a number: open a WhatsApp `link`, or ask for a code of `length` digits. */
export type PhoneConfirmationStart = DataOf<'postMePhone'>;
/** What to do next to sign in with a number: type a code of `length` digits, or open a WhatsApp `link` and wait on `challenge_id`. */
export type PhoneSignInStart = DataOf<'postAuthPhoneStart'>;
export type NotificationPreferences = DataOf<'getMeNotificationPreferences'>;
export type NotificationGroups = NonNullable<NotificationPreferences['push']>;
export type District = NonNullable<DataOf<'getPlacesOptions'>['districts']>[number];

/** The query an operation takes. */
export type QueryOf<Operation extends keyof operations> = operations[Operation] extends {
  parameters: { query?: infer Query };
}
  ? NonNullable<Query>
  : never;

type RowOf<Operation extends keyof operations> =
  NonNullable<DataOf<Operation>> extends readonly (infer Row)[] ? Row : never;

// Browsing (BUILD_PLAN W3). A list row and a page have the same shape; a place's page adds its
// items and offers.
export type Property = RowOf<'getProperties'>;
export type Provider = RowOf<'getProviders'>;
export type Place = RowOf<'getPlaces'>;
export type PlacePage = DataOf<'getPlacesId'>;
export type UsedItem = RowOf<'getUsedItems'>;
export type Photo = NonNullable<Property['photos']>[number];
export type Review = RowOf<'getProvidersProviderIdReviews'>;
export type PropertyQuery = QueryOf<'getProperties'>;
export type ProviderQuery = QueryOf<'getProviders'>;
export type PlaceQuery = QueryOf<'getPlaces'>;
export type UsedItemQuery = QueryOf<'getUsedItems'>;
export type RealEstateOptions = DataOf<'getRealEstateOptions'>;
export type ServicesOptions = DataOf<'getServicesOptions'>;
export type PlacesOptions = DataOf<'getPlacesOptions'>;
export type MarketplaceOptions = DataOf<'getMarketplaceOptions'>;
/**
 * The groups of a search. The docs give two examples (one with rows, one empty), which the
 * generator turns into two shapes; the one with rows describes both.
 */
export type SearchResults = Extract<DataOf<'getSearch'>, { trades?: { items?: { slug?: string }[] } }>;
export type Suggestion = RowOf<'getSearchSuggest'>;
export type Favorite = RowOf<'getMeFavorites'>;
export type FavoriteType = NonNullable<QueryOf<'getMeFavorites'>['type']>;
/** A revealed number: `phone` and a WhatsApp link. */
export type Contact = DataOf<'postProvidersProviderContact'>;
/** What the API gives to share an item: the link, a title, a ready message. */
export type ShareData = DataOf<'getPropertiesPropertyIdShare'>;
export type ReportBody = BodyOf<'postReports'>;
export type ViewingBody = BodyOf<'postPropertiesPropertyIdViewings'>;
export type Block = RowOf<'getMeBlocks'>;

// Publishing (BUILD_PLAN W4). An owner's listing carries its status, the rejection reason and
// what the owner may do next (`allowed_actions`).
/** A photo sent ahead of the form: its sizes are ready once `processing` is false. */
export type Upload = DataOf<'postUploads'>;
export type MyProperty = RowOf<'getMeProperties'>;
export type MyUsedItem = RowOf<'getMeUsedItems'>;
export type MyPlace = RowOf<'getMePlaces'>;
export type PlaceClaim = RowOf<'getMePlaceClaims'>;
export type MyProvider = DataOf<'getMeProvider'>;
export type PlaceItem = RowOf<'getPlacesPlaceIdItems'>;
export type PlaceOffer = RowOf<'getPlacesPlaceIdOffers'>;
export type PropertyBody = BodyOf<'postProperties'>;
export type PropertyChange = BodyOf<'patchPropertiesId'>;
export type UsedItemBody = BodyOf<'postUsedItems'>;
export type UsedItemChange = BodyOf<'patchUsedItemsUsedItem'>;
export type PlaceBody = BodyOf<'postPlaces'>;
export type PlaceChange = BodyOf<'patchPlacesId'>;
export type ProviderBody = BodyOf<'postMeProvider'>;
export type ProviderChange = BodyOf<'patchMeProvider'>;
export type PlaceItemBody = BodyOf<'postPlacesPlaceIdItems'>;
export type PlaceItemChange = BodyOf<'patchPlacesPlaceIdItemsPlaceItem'>;
export type PlaceOfferBody = BodyOf<'postPlacesPlaceIdOffers'>;
export type OpeningHours = BodyOf<'putPlacesPlaceHours'>;

// Requests (BUILD_PLAN W5). A request is not reviewed before it shows; its owner sees every reply,
// a replier only their own (`my_reply`).
export type MyRequest = RowOf<'getMeRequests'>;
export type RepliedRequest = RowOf<'getMeRequestReplies'>;
export type MatchedRequest = RowOf<'getRequestsForMe'>;
export type OpenRequest = RowOf<'getRequestsOpen'>;
/** A request's page: the owner's fields (`replies`, the counts, `allowed_actions`) or a reader's (`my_reply`). */
export type ServiceRequest = DataOf<'getRequestsServiceRequestId'>;
/** A reply: the owner reads every one; its author reads `my_reply`, which adds `hidden`. */
export type RequestReply = NonNullable<NonNullable<ServiceRequest>['my_reply']>;
export type RequestArea = BodyOf<'postRequests'>['area'];
export type RequestBody = BodyOf<'postRequests'>;
export type ReplyBody = BodyOf<'postRequestsServiceRequestReplies'>;
export type ReplyChange = BodyOf<'patchRequestsServiceRequestRepliesId'>;
export type OpenRequestQuery = QueryOf<'getRequestsOpen'>;

// Bookings, the urgent craftsman and reviews (BUILD_PLAN W6). A booking's moves are its
// `allowed_actions`; an urgent request is a booking with no craftsman until one is chosen.
export type Booking = DataOf<'getBookingsId'>;
export type BookingRow = RowOf<'getMeBookings'>;
export type IncomingBooking = RowOf<'getMeBookingsIncoming'>;
export type BookingStep = NonNullable<NonNullable<Booking>['timeline']>[number];
export type VisitBody = BodyOf<'postProvidersProviderIdBookings'>;
export type RescheduleBody = BodyOf<'postBookingsBookingIdReschedule'>;
export type MoveBody = BodyOf<'postBookingsBookingIdMove'>;
export type ReviewBody = BodyOf<'postBookingsBookingIdReview'>;
export type ReviewReplyBody = BodyOf<'postReviewsReviewIdReply'>;
export type UrgentRequest = DataOf<'getUrgentBookingId'>;
export type UrgentOffer = NonNullable<NonNullable<UrgentRequest>['offers']>[number];
export type UrgentBody = BodyOf<'postUrgent'>;
export type UrgentJob = RowOf<'getMeProviderUrgent'>;
export type UrgentJobOffer = BodyOf<'postUrgentBookingIdOffer'>;
export type UrgentStats = DataOf<'getMeProviderUrgentStats'>;
export type AvailabilityBody = BodyOf<'putMeProviderAvailability'>;

// Notifications and web push (BUILD_PLAN W7). A notification names the screen it is about by
// the API's own path (`route`); the site maps it.
export type AppNotification = RowOf<'getMeNotifications'>;
export type NotificationsRead = BodyOf<'postMeNotificationsRead'>;
export type NotificationsReadAnswer = DataOf<'postMeNotificationsRead'>;
export type DeviceTokenBody = BodyOf<'putMeDeviceToken'>;
