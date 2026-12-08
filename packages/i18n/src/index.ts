import { ar } from './ar';
import { en } from './en';
import type { Dictionary, MessageKey, MessageValues, PluralForms } from './types';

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

function isPlural(value: unknown): value is PluralForms {
  return typeof value === 'object' && value !== null && 'other' in value;
}

function lookup(dictionary: Dictionary, key: string): string | PluralForms | undefined {
  let node: unknown = dictionary;

  for (const part of key.split('.')) {
    if (typeof node !== 'object' || node === null || !(part in node)) {
      return undefined;
    }

    node = (node as Record<string, unknown>)[part];
  }

  return typeof node === 'string' || isPlural(node) ? node : undefined;
}

function fill(text: string, values: MessageValues): string {
  return text.replace(/\{(\w+)\}/g, (match, name: string) => (name in values ? String(values[name]) : match));
}

export type Translator = (key: MessageKey, values?: MessageValues) => string;

/**
 * A translator for one language. A plural text chooses its form from `values.count`; zero has
 * its own form in every language (Intl gives English no `zero` category).
 */
export function createTranslator(locale: Locale): Translator {
  const dictionary = dictionaries[locale];
  const plural = new Intl.PluralRules(locale);

  return (key, values = {}) => {
    const entry = lookup(dictionary, key);

    if (entry === undefined) {
      return key;
    }

    if (typeof entry === 'string') {
      return fill(entry, values);
    }

    const count = Number(values.count ?? 0);

    return fill(count === 0 ? entry.zero : entry[plural.select(count)], values);
  };
}
