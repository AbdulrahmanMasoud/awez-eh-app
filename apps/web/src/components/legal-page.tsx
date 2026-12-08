import { createTranslator, type Locale, type MessageKey } from '@awez/i18n';
import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { PageHeader } from '@/components/ui/page-header';

/**
 * The about, privacy and terms pages: a title, an opening line and titled sections, all from
 * `packages/i18n`. Their texts are drafts until the owner gives the final ones (DECISIONS).
 */
export const legalPages = {
  about: {
    path: '/about',
    title: 'legal.about.title',
    description: 'legal.about.description',
    intro: 'legal.about.intro',
    sections: [
      ['legal.about.s1.title', 'legal.about.s1.body'],
      ['legal.about.s2.title', 'legal.about.s2.body'],
      ['legal.about.s3.title', 'legal.about.s3.body'],
      ['legal.about.s4.title', 'legal.about.s4.body'],
    ],
  },
  privacy: {
    path: '/privacy',
    title: 'legal.privacy.title',
    description: 'legal.privacy.description',
    intro: 'legal.privacy.intro',
    sections: [
      ['legal.privacy.s1.title', 'legal.privacy.s1.body'],
      ['legal.privacy.s2.title', 'legal.privacy.s2.body'],
      ['legal.privacy.s3.title', 'legal.privacy.s3.body'],
      ['legal.privacy.s4.title', 'legal.privacy.s4.body'],
      ['legal.privacy.s5.title', 'legal.privacy.s5.body'],
    ],
  },
  terms: {
    path: '/terms',
    title: 'legal.terms.title',
    description: 'legal.terms.description',
    intro: 'legal.terms.intro',
    sections: [
      ['legal.terms.s1.title', 'legal.terms.s1.body'],
      ['legal.terms.s2.title', 'legal.terms.s2.body'],
      ['legal.terms.s3.title', 'legal.terms.s3.body'],
      ['legal.terms.s4.title', 'legal.terms.s4.body'],
      ['legal.terms.s5.title', 'legal.terms.s5.body'],
    ],
  },
} as const satisfies Record<
  string,
  {
    path: string;
    title: MessageKey;
    description: MessageKey;
    intro: MessageKey;
    sections: readonly (readonly [MessageKey, MessageKey])[];
  }
>;

export type LegalPageName = keyof typeof legalPages;

export function legalMetadata(name: LegalPageName, locale: Locale): Metadata {
  const t = createTranslator(locale);
  const page = legalPages[name];

  return {
    title: t(page.title),
    description: t(page.description),
    alternates: { canonical: page.path },
    openGraph: { title: t(page.title), description: t(page.description), url: page.path },
  };
}

export function LegalPage({ name, locale }: { name: LegalPageName; locale: Locale }): ReactNode {
  const t = createTranslator(locale);
  const page = legalPages[name];
  const others = (Object.keys(legalPages) as LegalPageName[]).filter((other) => other !== name);

  return (
    <div className="flex flex-col">
      <PageHeader title={t(page.title)} back="/me" locale={locale} />
      <article className="flex flex-col gap-5 p-4.5 leading-relaxed">
        <p className="text-lg">{t(page.intro)}</p>
        {page.sections.map(([title, body]) => (
          <section key={title} className="flex flex-col gap-1.5">
            <h2 className="text-lg font-bold">{t(title)}</h2>
            <p className="text-muted">{t(body)}</p>
          </section>
        ))}
        <nav aria-labelledby="legal-others" className="flex flex-col gap-2 border-t border-line pt-4">
          <h2 id="legal-others" className="text-sm font-semibold text-muted">
            {t('legal.others')}
          </h2>
          <ul className="flex flex-wrap gap-2">
            {others.map((other) => (
              <li key={other}>
                <Link
                  href={legalPages[other].path}
                  className="flex min-h-11 items-center rounded-full border border-line bg-card px-4 font-semibold"
                >
                  {t(legalPages[other].title)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </article>
    </div>
  );
}
