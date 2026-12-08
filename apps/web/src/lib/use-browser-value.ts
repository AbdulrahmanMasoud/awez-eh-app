'use client';

import { useSyncExternalStore } from 'react';

const noChange = (): (() => void) => () => undefined;

/**
 * A value only the browser knows (a permission, a stored choice), read at each draw: the
 * server's draw and the first one in the browser use `serverValue`, so they match. `read` must
 * return a primitive.
 */
export function useBrowserValue<T extends string | number | boolean | null>(read: () => T, serverValue: T): T {
  return useSyncExternalStore(noChange, read, () => serverValue);
}
