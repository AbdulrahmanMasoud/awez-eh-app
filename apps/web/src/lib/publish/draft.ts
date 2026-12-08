'use client';

import { useEffect, useRef, useState } from 'react';

import { type PhotoSlot, keptSlots } from './photos';

/**
 * A new listing's draft, kept on the device while it is typed (CLAUDE.md rule 9): reopening the
 * form brings it back, sending it clears it. One per account and kind, so a shared device does
 * not hand one resident's draft to another; signing out clears them all.
 */
export interface Draft<Values> {
  readonly values: Values;
  readonly photos: Readonly<Record<string, readonly PhotoSlot[]>>;
  readonly savedAt: string;
}

const PREFIX = 'awez.draft.';

function storage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function draftKey(account: string, kind: string): string {
  return `${PREFIX}${account}.${kind}`;
}

export function readDraft<Values>(key: string): Draft<Values> | null {
  const raw = storage()?.getItem(key);

  if (raw === null || raw === undefined) {
    return null;
  }

  try {
    return JSON.parse(raw) as Draft<Values>;
  } catch {
    return null;
  }
}

export function writeDraft<Values>(key: string, draft: Draft<Values>): void {
  try {
    storage()?.setItem(key, JSON.stringify(draft));
  } catch {
    // A full or refused storage only loses the draft, never the form.
  }
}

export function clearDraft(key: string): void {
  storage()?.removeItem(key);
}

/** Every draft of the device: a signed-out device keeps none. */
export function clearAllDrafts(): void {
  const store = storage();

  if (store === null) {
    return;
  }

  for (const key of Object.keys(store)) {
    if (key.startsWith(PREFIX)) {
      store.removeItem(key);
    }
  }
}

/** What a draft still holds when it is opened: photos the API forgot (24 hours) are dropped. */
export function restored<Values>(
  draft: Draft<Values> | null,
  now: Date,
): { draft: Draft<Values> | null; droppedPhotos: boolean } {
  if (draft === null) {
    return { draft: null, droppedPhotos: false };
  }

  let dropped = false;
  const photos: Record<string, PhotoSlot[]> = {};

  for (const [name, slots] of Object.entries(draft.photos)) {
    const kept = keptSlots(slots, now);

    dropped ||= kept.length < slots.length;
    photos[name] = kept;
  }

  return { draft: { ...draft, photos }, droppedPhotos: dropped };
}

/**
 * The draft of one form: what it held when the form opened, and a `keep` to call as it
 * changes (written half a second after the last change). `key` null keeps nothing (an edit).
 */
export function useDraft<Values>(key: string | null): {
  opened: Draft<Values> | null;
  droppedPhotos: boolean;
  keep: (values: Values, photos: Record<string, readonly PhotoSlot[]>) => void;
  clear: () => void;
} {
  const [{ draft: opened, droppedPhotos }] = useState(() =>
    restored(key === null ? null : readDraft<Values>(key), new Date()),
  );
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current !== null) {
        clearTimeout(timer.current);
      }
    },
    [],
  );

  return {
    opened,
    droppedPhotos,
    keep: (values, photos) => {
      if (key === null) {
        return;
      }

      if (timer.current !== null) {
        clearTimeout(timer.current);
      }

      timer.current = setTimeout(() => {
        const kept: Record<string, PhotoSlot[]> = {};

        for (const [name, slots] of Object.entries(photos)) {
          kept[name] = keptSlots(slots, new Date());
        }

        writeDraft(key, { values, photos: kept, savedAt: new Date().toISOString() });
      }, 500);
    },
    clear: () => {
      if (timer.current !== null) {
        clearTimeout(timer.current);
      }

      if (key !== null) {
        clearDraft(key);
      }
    },
  };
}
