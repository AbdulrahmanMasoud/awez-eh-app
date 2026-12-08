import type { ar } from './ar';

/** A text with one form per Intl.PluralRules category. */
export type PluralForms = Readonly<Record<Intl.LDMLPluralRule, string>>;

type Shape<T> = T extends string
  ? string
  : T extends PluralForms
    ? PluralForms
    : { readonly [K in keyof T]: Shape<T[K]> };

/** What every language provides: Arabic's keys, any text. */
export type Dictionary = Shape<typeof ar>;

type Leaves<T, Prefix extends string = ''> = T extends string | PluralForms
  ? never
  : {
      [K in keyof T & string]: T[K] extends string | PluralForms ? `${Prefix}${K}` : Leaves<T[K], `${Prefix}${K}.`>;
    }[keyof T & string];

/** Every text's key, dotted: `home.title`. */
export type MessageKey = Leaves<Dictionary>;

export type MessageValues = Readonly<Record<string, string | number>>;
