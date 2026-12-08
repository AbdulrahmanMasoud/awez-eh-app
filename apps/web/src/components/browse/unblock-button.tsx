'use client';

import { useI18n } from '@awez/i18n/react';
import { useRouter } from 'next/navigation';
import { type ReactNode, useState } from 'react';

import { buttonClass } from '@/components/ui/button';
import { problemOf } from '@/lib/browse/act';
import { announce } from '@/lib/toast';

/** Lifts a block; the list is then drawn again by the server. */
export function UnblockButton({ userId }: { userId: string }): ReactNode {
  const { locale, t } = useI18n();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function unblock(): Promise<void> {
    setBusy(true);

    try {
      const { unblockAccount } = await import('@/lib/browse/actions');

      await unblockAccount(locale, userId);
      router.refresh();
    } catch (error) {
      announce(problemOf(error, t('state.errorFallback')), 'problem');
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => void unblock()}
      className={buttonClass('outline', 'min-h-10 px-3')}
    >
      {t(busy ? 'state.saving' : 'blocks.unblock')}
    </button>
  );
}
