'use client';

import { type ReactNode, createContext, useContext, useMemo } from 'react';

import { type Locale, type Translator, createTranslator, defaultLocale } from './index';

interface I18n {
  readonly locale: Locale;
  readonly t: Translator;
}

const I18nContext = createContext<I18n>({ locale: defaultLocale, t: createTranslator(defaultLocale) });

/** Gives the components below their language. Both apps use it; it knows nothing of the DOM. */
export function I18nProvider({ locale, children }: { locale: Locale; children: ReactNode }): ReactNode {
  const value = useMemo(() => ({ locale, t: createTranslator(locale) }), [locale]);

  return <I18nContext value={value}>{children}</I18nContext>;
}

export function useI18n(): I18n {
  return useContext(I18nContext);
}

export function useT(): Translator {
  return useContext(I18nContext).t;
}
