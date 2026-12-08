import { type MessageKey, createTranslator } from '@awez/i18n';
import type { Metadata } from 'next';

import { currentLocale } from './locale';

/**
 * A signed-in screen's title, kept out of search engines. In a file of its own: a page that
 * imports it from a module holding client components gets their code in its first load, even
 * for a guest who never sees them.
 */
export async function screenMetadata(titleKey: MessageKey): Promise<Metadata> {
  return { title: createTranslator(await currentLocale())(titleKey), robots: { index: false } };
}
