import { createTranslator } from '@awez/i18n';
import { formatDate } from '@awez/logic';
import { UserRound } from 'lucide-react';
import type { Metadata } from 'next';
import Image from 'next/image';
import type { ReactNode } from 'react';

import { UnblockButton } from '@/components/browse/unblock-button';
import { ErrorState } from '@/components/error-state';
import { PageHeader } from '@/components/ui/page-header';
import { loadBlocks, viewer } from '@/server/browse';
import { requireSession } from '@/server/guard';

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await viewer();

  return { title: createTranslator(locale)('blocks.title'), robots: { index: false } };
}

/** The accounts the resident blocked: their listings are hidden and they cannot make contact. */
export default async function BlocksPage(): Promise<ReactNode> {
  await requireSession('/me/blocks');

  const { locale } = await viewer();
  const t = createTranslator(locale);
  const answer = await loadBlocks();

  return (
    <div className="flex flex-col gap-4 p-4.5">
      <PageHeader title={t('blocks.title')} back="/me" locale={locale} />
      {!answer.ok ? (
        <ErrorState failure={answer.failure} />
      ) : answer.value.length === 0 ? (
        <p className="rounded-xl bg-card p-6 text-center text-muted">{t('blocks.empty')}</p>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {answer.value.map((block) => (
            <li key={block.user_id} className="flex items-center gap-3 rounded-xl bg-card p-3">
              {block.avatar_url ? (
                <Image
                  src={block.avatar_url}
                  alt=""
                  width={44}
                  height={44}
                  unoptimized
                  className="size-11 rounded-full"
                />
              ) : (
                <span className="flex size-11 items-center justify-center rounded-full bg-background text-muted">
                  <UserRound aria-hidden="true" className="size-5" />
                </span>
              )}
              <div className="flex flex-1 flex-col">
                <span className="font-semibold">{block.name}</span>
                {block.blocked_at ? (
                  <span className="text-sm text-muted">
                    {t('blocks.since', { date: formatDate(block.blocked_at, locale) })}
                  </span>
                ) : null}
              </div>
              {block.user_id ? <UnblockButton userId={block.user_id} /> : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
