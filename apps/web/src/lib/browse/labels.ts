import type { Locale } from '@awez/i18n';

/** An option of the API's lists: a value with its two names, or an id with them. */
interface Named {
  readonly value?: string;
  readonly id?: string;
  readonly label_ar?: string;
  readonly label_en?: string;
  readonly name_ar?: string;
  readonly name_en?: string;
}

/** The API names every option in both languages: the one to show. */
export function nameOf(option: Named, locale: Locale): string {
  return (locale === 'en' ? (option.label_en ?? option.name_en) : (option.label_ar ?? option.name_ar)) ?? '';
}

/** Value (or id) → name, for the labels of cards and filters. */
export function labelsOf(options: readonly Named[] | undefined, locale: Locale): ReadonlyMap<string, string> {
  return new Map((options ?? []).map((option) => [option.value ?? option.id ?? '', nameOf(option, locale)]));
}

/** A name, or the value itself when the API added one the site does not know yet. */
export function labelFor(labels: ReadonlyMap<string, string>, value: string | null | undefined): string {
  return value ? (labels.get(value) ?? value) : '';
}
