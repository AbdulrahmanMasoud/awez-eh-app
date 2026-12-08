import { useMemo, useSyncExternalStore } from 'react';

/**
 * The resident's last searches, kept on this device only (never sent anywhere): a convenience,
 * like a browser's own history. Words only, no account data.
 */
const KEY = 'awez:recent-searches';
const MAX = 6;
const CHANGED = 'awez:recent-searches-changed';

export function readRecent(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');

    return Array.isArray(value)
      ? value.filter((entry): entry is string => typeof entry === 'string').slice(0, MAX)
      : [];
  } catch {
    return [];
  }
}

export function rememberSearch(term: string): void {
  const clean = term.trim();

  if (clean.length < 2) {
    return;
  }

  try {
    localStorage.setItem(
      KEY,
      JSON.stringify([clean, ...readRecent().filter((entry) => entry !== clean)].slice(0, MAX)),
    );
    window.dispatchEvent(new Event(CHANGED));
  } catch {
    // Private mode or a full storage: searching still works, it is only not remembered.
  }
}

export function clearRecent(): void {
  try {
    localStorage.removeItem(KEY);
    window.dispatchEvent(new Event(CHANGED));
  } catch {
    // Nothing to clear.
  }
}

function subscribe(changed: () => void): () => void {
  window.addEventListener(CHANGED, changed);
  window.addEventListener('storage', changed);

  return () => {
    window.removeEventListener(CHANGED, changed);
    window.removeEventListener('storage', changed);
  };
}

function snapshot(): string {
  try {
    return localStorage.getItem(KEY) ?? '';
  } catch {
    return '';
  }
}

/** The list, kept in step with every change; empty on the server, so the page hydrates cleanly. */
export function useRecent(): string[] {
  const raw = useSyncExternalStore(subscribe, snapshot, () => '');

  // `raw` is what is stored: it is read again only when it changed.
  return useMemo(() => (raw ? readRecent() : []), [raw]);
}
