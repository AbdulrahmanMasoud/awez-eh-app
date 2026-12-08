import type { operations } from './schema';

/** The `data` of an operation's 200 answer, as the OpenAPI file gives it. Never written by hand. */
export type DataOf<Operation extends keyof operations> = operations[Operation] extends {
  responses: { 200: { content: { 'application/json': { data?: infer Data } } } };
}
  ? Data
  : never;

export type AppConfig = DataOf<'getAppConfig'>;
export type Account = DataOf<'getMe'>;
