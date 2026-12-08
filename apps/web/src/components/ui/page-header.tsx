import { createTranslator, type Locale } from '@awez/i18n';
import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

/** The demo's top bar of an inner screen: back, then the screen's name. */
export function PageHeader({ title, back, locale }: { title: string; back: string; locale: Locale }): ReactNode {
  const t = createTranslator(locale);

  return (
    <header className="flex items-center gap-2 px-3 pt-3">
      <Link
        href={back}
        aria-label={t('state.back')}
        className="flex size-11 items-center justify-center rounded-full text-ink"
      >
        {/* Points to where reading starts: right in Arabic, left in English. The turn is on a
            span: an SVG element does not take the page's direction. */}
        <span aria-hidden="true" className="flex ltr:rotate-180">
          <ChevronRight className="size-6" />
        </span>
      </Link>
      <h1 className="text-lg font-bold">{title}</h1>
    </header>
  );
}
