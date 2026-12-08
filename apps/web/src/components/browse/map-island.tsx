'use client';

import dynamic from 'next/dynamic';
import type { ReactNode } from 'react';

import { Skeleton } from '@/components/skeleton';

import type { Point } from './area-config';

/**
 * The map's code (MapLibre, about 250 KB) is fetched only when the map is asked for: the list
 * screens do not carry it (CLAUDE.md: loaded only on screens with a map).
 */
const MapView = dynamic(() => import('./map-view'), {
  ssr: false,
  loading: () => <Skeleton className="h-80 rounded-xl lg:h-[28rem]" />,
});

export function MapIsland({ points }: { points: readonly Point[] }): ReactNode {
  return <MapView points={points} />;
}
