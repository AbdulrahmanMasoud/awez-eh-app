import type { Dictionary, MessageKey, MessageValues, PluralForms } from './types';

/*
 * The translator without the dictionaries: a browser is handed the one dictionary it needs by
 * the server (`I18nProvider`), so no page ships both languages as JavaScript.
 */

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
export function translatorOf(dictionary: Dictionary, locale: string): Translator {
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
