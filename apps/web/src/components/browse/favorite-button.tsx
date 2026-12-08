'use client';

import type { FavoriteType } from '@awez/api';
import { useI18n } from '@awez/i18n/react';
import { Heart } from 'lucide-react';
import { type ReactNode, useState } from 'react';

import { needsSignIn, problemOf, roundButton } from '@/lib/browse/act';
import { announce } from '@/lib/toast';

// What it asks the API (`lib/browse/actions`) is fetched on the first tap, not with the page.

/** The heart: saves and removes at once, and goes back if the API refuses. */
export function FavoriteButton({
  type,
  id,
  saved,
  signedIn,
  className = 'bg-card shadow-sm',
}: {
  type: FavoriteType;
  id: string;
  saved: boolean;
  signedIn: boolean;
  className?: string;
}): ReactNode {
  const { locale, t } = useI18n();
  const [on, setOn] = useState(saved);
  const [busy, setBusy] = useState(false);

  async function toggle(): Promise<void> {
    if (needsSignIn(signedIn)) {
      return;
    }

    const next = !on;

    setOn(next);
    setBusy(true);

    try {
      const { setFavorite } = await import('@/lib/browse/actions');

      await setFavorite(locale, type, id, next);
      announce(t(next ? 'actions.favoriteAdded' : 'actions.favoriteRemoved'));
    } catch (error) {
      setOn(!next);

      if (!needsSignIn(true, error)) {
        announce(problemOf(error, t('state.errorFallback')), 'problem');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={t(on ? 'actions.favoriteRemove' : 'actions.favoriteAdd')}
      disabled={busy}
      onClick={() => void toggle()}
      className={`${roundButton} ${className} ${on ? 'text-danger' : 'text-ink'}`}
    >
      <Heart aria-hidden="true" className="size-5" fill={on ? 'currentColor' : 'none'} />
    </button>
  );
}
