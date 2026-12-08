import { describe, expect, it } from 'vitest';
import { createTranslator, defaultLocale, dictionaries, direction, locales, resolveLocale } from './index';

function keys(node: unknown, prefix = ''): string[] {
  if (typeof node !== 'object' || node === null || 'other' in node) {
    return [prefix];
  }

  return Object.entries(node).flatMap(([key, value]) => keys(value, prefix === '' ? key : `${prefix}.${key}`));
}

function placeholders(node: unknown): string[] {
  const text = typeof node === 'string' ? node : JSON.stringify(node);

  return [...new Set(text.match(/\{\w+\}/g) ?? [])].sort();
}

function at(node: unknown, key: string): unknown {
  return key.split('.').reduce<unknown>((value, part) => (value as Record<string, unknown>)[part], node);
}

describe('the dictionaries', () => {
  it('is Arabic first, right to left', () => {
    expect(defaultLocale).toBe('ar');
    expect(direction('ar')).toBe('rtl');
    expect(direction('en')).toBe('ltr');
  });

  it('has the same keys in every language', () => {
    for (const locale of locales) {
      expect(keys(dictionaries[locale]).sort()).toEqual(keys(dictionaries.ar).sort());
    }
  });

  it('fills the same values in every language', () => {
    for (const key of keys(dictionaries.ar)) {
      expect(placeholders(at(dictionaries.en, key)), key).toEqual(placeholders(at(dictionaries.ar, key)));
    }
  });

  it('leaves no text empty', () => {
    for (const locale of locales) {
      for (const key of keys(dictionaries[locale])) {
        const value = at(dictionaries[locale], key);

        for (const text of typeof value === 'string' ? [value] : Object.values(value as object)) {
          expect(String(text).trim(), `${locale}:${key}`).not.toBe('');
        }
      }
    }
  });
});

describe('translating', () => {
  const ar = createTranslator('ar');
  const en = createTranslator('en');

  it('returns the text of the language', () => {
    expect(ar('nav.home')).toBe('الرئيسية');
    expect(en('nav.home')).toBe('Home');
  });

  it('fills named values', () => {
    expect(ar('home.greetingNamed', { greeting: 'صباح الخير', name: 'منى' })).toBe('صباح الخير يا منى');
  });

  it('chooses the Arabic plural form', () => {
    expect(ar('units.results', { count: 0 })).toBe('مفيش نتايج');
    expect(ar('units.results', { count: 1 })).toBe('نتيجة واحدة');
    expect(ar('units.results', { count: 2 })).toBe('نتيجتين');
    expect(ar('units.results', { count: 5 })).toBe('5 نتايج');
    expect(ar('units.results', { count: 11 })).toBe('11 نتيجة');
    expect(ar('units.results', { count: 100 })).toBe('100 نتيجة');
  });

  it('chooses the English plural form, with zero on its own', () => {
    expect(en('units.results', { count: 0 })).toBe('No results');
    expect(en('units.results', { count: 1 })).toBe('One result');
    expect(en('units.results', { count: 7 })).toBe('7 results');
  });
});

describe('choosing the language', () => {
  it('takes the stored choice before the browser', () => {
    expect(resolveLocale('en', 'ar-EG,ar;q=0.9')).toBe('en');
  });

  it('reads the browser languages in order', () => {
    expect(resolveLocale(undefined, 'fr-FR,en-US;q=0.8,ar;q=0.5')).toBe('en');
  });

  it('falls back to Arabic', () => {
    expect(resolveLocale(null, 'fr,de')).toBe('ar');
    expect(resolveLocale()).toBe('ar');
    expect(resolveLocale('xx')).toBe('ar');
  });
});
