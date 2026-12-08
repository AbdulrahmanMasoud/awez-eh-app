import { QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { cacheMaxAge, dropOfflineCache, restoreOfflineCache, saveOfflineCache } from './offline-cache';
import { sessionKey } from './session';

const signedIn = (id: string) => ({ signed_in: true, user: { id, name: 'سارة' }, needs_phone: false });

function filled(account: string): QueryClient {
  const client = new QueryClient();

  client.setQueryData(sessionKey, signedIn(account));
  client.setQueryData(['me', 'bookings', 'mine'], { pages: [{ rows: [{ id: 'b-1' }] }] });

  return client;
}

describe('the signed-in screens’ last data, kept for offline', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('brings back what the account last saw', () => {
    saveOfflineCache(filled('a-1'), Date.now());

    const next = new QueryClient();

    restoreOfflineCache(next, Date.now());

    expect(next.getQueryData(['me', 'bookings', 'mine'])).toEqual({ pages: [{ rows: [{ id: 'b-1' }] }] });
    expect(next.getQueryData(sessionKey)).toEqual(signedIn('a-1'));
  });

  it('keeps nothing for a guest, and forgets it at sign-out', () => {
    const guest = new QueryClient();

    guest.setQueryData(sessionKey, { signed_in: false, user: null, needs_phone: false });
    saveOfflineCache(guest, Date.now());
    expect(window.localStorage.getItem('awez.cache')).toBeNull();

    saveOfflineCache(filled('a-1'), Date.now());
    dropOfflineCache();
    expect(window.localStorage.getItem('awez.cache')).toBeNull();
  });

  it('does not bring back data older than a week', () => {
    const now = Date.now();

    saveOfflineCache(filled('a-1'), now - cacheMaxAge - 1);

    const next = new QueryClient();

    restoreOfflineCache(next, now);
    expect(next.getQueryData(sessionKey)).toBeUndefined();
    expect(window.localStorage.getItem('awez.cache')).toBeNull();
  });

  it('does not keep a failed or still-loading query', () => {
    const client = filled('a-1');

    void client.prefetchQuery({ queryKey: ['me', 'pending'], queryFn: () => new Promise(() => undefined) });
    saveOfflineCache(client, Date.now());

    const kept = window.localStorage.getItem('awez.cache') ?? '';

    expect(kept).not.toContain('pending');
  });
});
