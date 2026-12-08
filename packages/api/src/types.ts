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
export type NotificationPreferences = DataOf<'getMeNotificationPreferences'>;
export type NotificationGroups = NonNullable<NotificationPreferences['push']>;
export type District = NonNullable<DataOf<'getPlacesOptions'>['districts']>[number];
