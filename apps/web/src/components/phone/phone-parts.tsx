'use client';

import type { ApiError } from '@awez/api';
import { useI18n } from '@awez/i18n/react';
import { parseInstant } from '@awez/logic';
import { type ReactNode, useEffect, useState } from 'react';

import { ErrorNote } from '@/components/ui/notice';

/** How often a screen asks whether the WhatsApp message arrived. */
export const pollEvery = 3000;

/** Whether the API's `expires_at` has passed; turns true by itself when it does. */
export function useExpired(expiresAtText: string | undefined): boolean {
  const expiresAt = (expiresAtText ? parseInstant(expiresAtText)?.getTime() : undefined) ?? Number.POSITIVE_INFINITY;
  const [expired, setExpired] = useState(() => Date.now() >= expiresAt);

  useEffect(() => {
    if (!Number.isFinite(expiresAt)) {
      return undefined;
    }

    const timer = setTimeout(() => setExpired(true), Math.max(0, expiresAt - Date.now()));

    return () => clearTimeout(timer);
  }, [expiresAt]);

  return expired;
}

/**
 * Calls `ask` every few seconds until `stop`, only while the tab is visible: the resident is in
 * WhatsApp meanwhile, and the screen asks again as soon as they come back.
 */
export function usePoll(ask: () => void, stop: boolean): void {
  useEffect(() => {
    if (stop) {
      return undefined;
    }

    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        ask();
      }
    }, pollEvery);

    return () => clearInterval(timer);
  }, [ask, stop]);
}

/** The API's message, with the tries left when it counted them. */
export function CodeProblem({ error }: { error: ApiError }): ReactNode {
  const { t } = useI18n();
  const left = error.numberDetail('attempts_left');

  return (
    <ErrorNote>
      {error.message || t('state.errorFallback')}
      {left === undefined ? null : ` ${t('phone.attemptsLeft', { count: left })}`}
    </ErrorNote>
  );
}
