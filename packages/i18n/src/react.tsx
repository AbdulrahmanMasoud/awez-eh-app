'use client';

import { type ReactNode, createContext, useContext, useMemo } from 'react';

import { type Translator, translatorOf } from './translator';
import type { Dictionary } from './types';

interface I18n {
  readonly locale: string;
  readonly t: Translator;
}

// Outside a provider a text is its own key: visible in a test, never a crash.
const I18nContext = createContext<I18n>({ locale: 'ar', t: (key) => key });

/**
 * Gives the components below their language. The dictionary is handed in (by the server on the
 * web, so it travels with the page and not in the JavaScript); this file knows nothing of the
 * DOM and holds no texts.
 */
export function I18nProvider({
  locale,
  dictionary,
  children,
}: {
  locale: string;
  dictionary: Dictionary;
  children: ReactNode;
}): ReactNode {
  const value = useMemo(() => ({ locale, t: translatorOf(dictionary, locale) }), [locale, dictionary]);

  return <I18nContext value={value}>{children}</I18nContext>;
}

export function useI18n(): I18n {
  return useContext(I18nContext);
}

export function useT(): Translator {
  return useContext(I18nContext).t;
}
