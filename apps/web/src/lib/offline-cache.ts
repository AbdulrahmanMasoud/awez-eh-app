import { type DehydratedState, type QueryClient, dehydrate, hydrate } from '@tanstack/react-query';

import type { Session } from './session';

/*
 * The signed-in screens' last data, kept in this browser so a bad connection shows it with the
 * "offline" note instead of an error (CLAUDE.md rule 9, BUILD_PLAN W7). Only for a signed-in
 * account, with the account it belongs to; gone at sign-out and account deletion, and after a
 * week. The token is never in it: it stays in its httpOnly cookie.
 */

const storageKey = 'awez.cache';
/** Older than this is not shown. */
export const cacheMaxAge = 7 * 24 * 60 * 60 * 1000;

interface Kept {
  readonly account: string;
  readonly savedAt: number;
  readonly state: DehydratedState;
}

function accountOf(client: QueryClient): string | null {
  const session = client.getQueryData<Session>(['session']);

  return session?.signed_in === true ? (session.user?.id ?? null) : null;
}

export function saveOfflineCache(client: QueryClient, now: number): void {
  const account = accountOf(client);

  try {
    if (account === null) {
      window.localStorage.removeItem(storageKey);

      return;
    }

    const kept: Kept = {
      account,
      savedAt: now,
      state: dehydrate(client, { shouldDehydrateQuery: (query) => query.state.status === 'success' }),
    };

    window.localStorage.setItem(storageKey, JSON.stringify(kept));
  } catch {
    // Storage full or blocked: the screens still work online.
  }
}

export function dropOfflineCache(): void {
  try {
    window.localStorage.removeItem(storageKey);
  } catch {
    // Nothing kept.
  }
}

function readKept(): Kept | null {
  try {
    const value = window.localStorage.getItem(storageKey);

    return value === null ? null : (JSON.parse(value) as Kept);
  } catch {
    return null;
  }
}

/** What was kept, put back in the query cache; a week-old or unreadable record is dropped. */
export function restoreOfflineCache(client: QueryClient, now: number): void {
  const kept = readKept();

  if (kept === null || typeof kept.savedAt !== 'number' || now - kept.savedAt > cacheMaxAge) {
    dropOfflineCache();

    return;
  }

  hydrate(client, kept.state);
}

/**
 * Keeps the cache saved while the screens use it (at most once a second), and drops what was
 * kept when the session says another account, or none, is signed in. Returns the way to stop.
 */
export function keepOfflineCache(client: QueryClient): () => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let account = accountOf(client);

  const unsubscribe = client.getQueryCache().subscribe((event) => {
    if (event.query.queryKey[0] === 'session') {
      const now = accountOf(client);

      if (event.query.state.status === 'success' && now !== account) {
        // Another account: what the previous one saw is not shown.
        if (account !== null) {
          client.removeQueries({ predicate: (query) => query.queryKey[0] !== 'session' });
        }

        account = now;
      }
    }

    if (timer === null) {
      timer = setTimeout(() => {
        timer = null;
        saveOfflineCache(client, Date.now());
      }, 1000);
    }
  });

  return () => {
    unsubscribe();

    if (timer !== null) {
      clearTimeout(timer);
    }
  };
}
