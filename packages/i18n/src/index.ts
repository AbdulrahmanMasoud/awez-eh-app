import { ar } from './ar';
import { en } from './en';
import { type Translator, translatorOf } from './translator';
import type { Dictionary } from './types';

export type { Dictionary, MessageKey, MessageValues, PluralForms } from './types';

export const locales = ['ar', 'en'] as const;
export type Locale = (typeof locales)[number];

/** Arabic first (CLAUDE.md rule 5). */
export const defaultLocale: Locale = 'ar';

export const dictionaries: Readonly<Record<Locale, Dictionary>> = { ar, en };

export type Direction = 'rtl' | 'ltr';

export function direction(locale: Locale): Direction {
  return locale === 'ar' ? 'rtl' : 'ltr';
}

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (locales as readonly string[]).includes(value);
}

/**
 * The language of an `Accept-Language` header or a stored choice: the first one we have, else
 * Arabic.
 */
export function resolveLocale(...candidates: readonly (string | null | undefined)[]): Locale {
  for (const candidate of candidates) {
    for (const part of (candidate ?? '').split(',')) {
      const language = part.split(';')[0]?.trim().toLowerCase().split('-')[0];

      if (isLocale(language)) {
        return language;
      }
    }
  }

  return defaultLocale;
}

export { type Translator, translatorOf } from './translator';

/** A translator for one language, from the dictionaries this package holds. */
export function createTranslator(locale: Locale): Translator {
  return translatorOf(dictionaries[locale], locale);
}
