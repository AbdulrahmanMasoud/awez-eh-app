'use client';

import { useI18n } from '@awez/i18n/react';
import { Share2 } from 'lucide-react';
import { type ReactNode, useState } from 'react';

import { problemOf, roundButton } from '@/lib/browse/act';
import type { Area } from '@/lib/browse/areas';
import { announce } from '@/lib/toast';

/** Shares with the API's own text and link: the device's share sheet, or the clipboard. */
export function ShareButton({
  area,
  id,
  className = 'bg-card shadow-sm',
}: {
  area: Area;
  id: string;
  className?: string;
}): ReactNode {
  const { locale, t } = useI18n();
  const [busy, setBusy] = useState(false);

  async function share(): Promise<void> {
    setBusy(true);

    try {
      const { shareOf } = await import('@/lib/browse/actions');
      const data = await shareOf(locale, area, id);

      if (typeof navigator.share === 'function') {
        // The API's text already ends with the link.
        await navigator.share({ title: data.title ?? '', text: data.text ?? data.url ?? '' });
      } else {
        await navigator.clipboard.writeText(data.text ?? data.url ?? '');
        announce(t('actions.shareCopied'));
      }
    } catch (error) {
      // Closing the share sheet is not a failure.
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        announce(problemOf(error, t('state.errorFallback')), 'problem');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      aria-label={t('actions.share')}
      disabled={busy}
      onClick={() => void share()}
      className={`${roundButton} ${className} text-ink`}
    >
      <Share2 aria-hidden="true" className="size-5" />
    </button>
  );
}
