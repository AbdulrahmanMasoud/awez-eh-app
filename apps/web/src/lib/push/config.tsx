'use client';

import { createContext, type ReactNode, useContext } from 'react';

import type { PushConfig } from '@/config';

/*
 * The push settings, read on the server where the image runs and handed down by the layout.
 * On its own, with no other import: the layout's providers are in every page's first load.
 */
const PushConfigContext = createContext<PushConfig>({ mode: 'off' });

export function PushConfigProvider({ config, children }: { config: PushConfig; children: ReactNode }): ReactNode {
  return <PushConfigContext.Provider value={config}>{children}</PushConfigContext.Provider>;
}

export function usePushConfig(): PushConfig {
  return useContext(PushConfigContext);
}
