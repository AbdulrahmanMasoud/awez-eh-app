import { type MessageKey, createTranslator } from '@awez/i18n';
import { Building2, ChevronLeft, Home, type LucideIcon, MessageSquarePlus, Package, Store, Wrench } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { PageHeader } from '@/components/ui/page-header';
import { currentLocale } from '@/server/locale';

export async function generateMetadata(): Promise<Metadata> {
  return { title: createTranslator(await currentLocale())('publish.addTitle'), robots: { index: false } };
}

interface Choice {
  readonly href: string;
  readonly label: MessageKey;
  readonly hint?: MessageKey;
  readonly icon: LucideIcon;
  readonly tone: string;
}

/**
 * The demo adds every kind through one form with a chip for the kind; the API takes each kind
 * with its own fields, so the choice comes first and opens that kind's form (DECISIONS.md).
 */
const choices: readonly Choice[] = [
  {
    href: '/requests/new',
    label: 'publish.chooseRequest',
    hint: 'publish.chooseRequestHint',
    icon: MessageSquarePlus,
    tone: 'bg-yellow/30 text-ink',
  },
  {
    href: '/add/property?purpose=sale',
    label: 'publish.chooseSale',
    icon: Building2,
    tone: 'bg-green-light text-green-dark',
  },
  {
    href: '/add/property?purpose=rent',
    label: 'publish.chooseRent',
    icon: Home,
    tone: 'bg-green-light text-green-dark',
  },
  {
    href: '/me/provider',
    label: 'publish.chooseProvider',
    hint: 'publish.chooseProviderHint',
    icon: Wrench,
    tone: 'bg-orange-light text-orange',
  },
  { href: '/add/place', label: 'publish.choosePlace', icon: Store, tone: 'bg-orange-light text-orange' },
  { href: '/add/used', label: 'publish.chooseUsed', icon: Package, tone: 'bg-line text-ink' },
];

/** What to add: each choice opens its own form, which asks to sign in when needed. */
export default async function AddPage(): Promise<ReactNode> {
  const locale = await currentLocale();
  const t = createTranslator(locale);

  return (
    <div className="flex flex-col">
      <PageHeader title={t('publish.addTitle')} back="/" locale={locale} />
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 p-4.5">
        <p className="text-muted">{t('publish.addLead')}</p>
        <ul className="flex flex-col gap-2.5">
          {choices.map((choice) => (
            <li key={choice.href}>
              <Link href={choice.href} className="flex min-h-16 items-center gap-3 rounded-xl bg-card p-3">
                <span className={`flex size-12 shrink-0 items-center justify-center rounded-lg ${choice.tone}`}>
                  <choice.icon aria-hidden="true" className="size-6" />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="font-semibold">{t(choice.label)}</span>
                  {choice.hint ? <span className="text-sm text-muted">{t(choice.hint)}</span> : null}
                </span>
                <ChevronLeft aria-hidden="true" className="size-4 text-muted ltr:rotate-180" />
              </Link>
            </li>
          ))}
        </ul>
        <section className="flex flex-col gap-2 rounded-xl border border-dashed border-line p-4">
          <p className="text-sm text-muted">{t('publish.claimHint')}</p>
          <Link href="/places" className="text-sm font-semibold text-green-dark underline underline-offset-4">
            {t('publish.claimFind')}
          </Link>
        </section>
      </div>
    </div>
  );
}
