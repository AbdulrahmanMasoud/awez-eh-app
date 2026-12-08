'use client';

import { useT } from '@awez/i18n/react';
import { WifiOff } from 'lucide-react';
import type { ReactNode } from 'react';

import { useOnline } from '@/lib/use-online';

/** Says plainly that what is on the screen may be old (CLAUDE.md rule 9). */
export function OfflineBanner(): ReactNode {
  const t = useT();
  const online = useOnline();

  return (
    <div role="status" aria-live="polite">
      {online ? null : (
        <p className="flex items-center gap-2 bg-orange-light px-4 py-3 text-sm font-medium text-orange-dark">
          <WifiOff aria-hidden="true" className="size-5 shrink-0" />
          {t('state.offlineBanner')}
        </p>
      )}
    </div>
  );
}
