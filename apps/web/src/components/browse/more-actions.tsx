'use client';

import type { FavoriteType } from '@awez/api';
import { useI18n } from '@awez/i18n/react';
import { Ellipsis, Flag, UserX } from 'lucide-react';
import dynamic from 'next/dynamic';
import { type ReactNode, useState } from 'react';

import { needsSignIn, roundButton } from '@/lib/browse/act';

// The sheets, their form library and the typed client load when one is opened.
const ReportDialog = dynamic(() => import('./dialogs').then((module) => module.ReportDialog), { ssr: false });
const BlockDialog = dynamic(() => import('./dialogs').then((module) => module.BlockDialog), { ssr: false });

/** Report the item, block its advertiser: behind one quiet button. */
export function MoreActions({
  type,
  id,
  account,
  signedIn,
  backHref,
}: {
  type: FavoriteType;
  id: string;
  /** The advertiser's account, when the API names one: a brokered property and an unowned place have none. */
  account: { id: string; name: string } | null;
  signedIn: boolean;
  /** Where to go once the advertiser is blocked: this page will be gone. */
  backHref: string;
}): ReactNode {
  const { t } = useI18n();
  const [menu, setMenu] = useState(false);
  const [dialog, setDialog] = useState<'report' | 'block' | null>(null);

  function choose(next: 'report' | 'block'): void {
    setMenu(false);

    if (!needsSignIn(signedIn)) {
      setDialog(next);
    }
  }

  const item = 'flex min-h-12 w-full items-center gap-3 px-4 text-start';

  return (
    <div className="relative">
      <button
        type="button"
        aria-label={t('actions.more')}
        aria-expanded={menu}
        onClick={() => setMenu((shown) => !shown)}
        className={`${roundButton} bg-card text-ink shadow-sm`}
      >
        <Ellipsis aria-hidden="true" className="size-5" />
      </button>
      {menu ? (
        <div className="absolute end-0 top-12 z-10 w-60 overflow-hidden rounded-lg border border-line bg-card shadow-lg">
          <button type="button" onClick={() => choose('report')} className={item}>
            <Flag aria-hidden="true" className="size-4.5 text-muted" />
            {t('actions.report')}
          </button>
          {account !== null && (
            <button
              type="button"
              onClick={() => choose('block')}
              className={`${item} border-t border-line text-danger`}
            >
              <UserX aria-hidden="true" className="size-4.5" />
              {t('actions.block')}
            </button>
          )}
        </div>
      ) : null}
      {dialog === 'report' ? <ReportDialog type={type} id={id} onClose={() => setDialog(null)} /> : null}
      {dialog === 'block' && account !== null ? (
        <BlockDialog account={account} backHref={backHref} onClose={() => setDialog(null)} />
      ) : null}
    </div>
  );
}
