'use client';

import 'maplibre-gl/dist/maplibre-gl.css';

import { useI18n } from '@awez/i18n/react';
import { LngLatBounds, Map as MapLibre, Marker, NavigationControl, setWorkerUrl } from 'maplibre-gl';
import { type ReactNode, useEffect, useRef, useState } from 'react';

import { publicConfig } from '@/config';

import type { Point } from './area-config';

// MapLibre finds its worker next to its own file, which a bundler moves: the bundler is told
// to emit the worker as a file of its own, and MapLibre where it went.
setWorkerUrl(new URL('maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url).href);

/**
 * The pins of one page of results. A place has its exact spot; a listing's spot is rounded by
 * the API (about 100 m), so it is drawn as an area, not a pin that pretends to be a door.
 * Each pin is a link to its page: the map adds nothing the list below does not have.
 */
function canDrawMaps(): boolean {
  try {
    return document.createElement('canvas').getContext('webgl2') !== null;
  } catch {
    return false;
  }
}

export default function MapView({ points }: { points: readonly Point[] }): ReactNode {
  const { t, locale } = useI18n();
  const container = useRef<HTMLDivElement>(null);
  // Drawn only in the browser (`ssr: false`), so the check can run on the first render.
  const [failed, setFailed] = useState(() => !canDrawMaps());

  useEffect(() => {
    const element = container.current;

    if (element === null || failed) {
      return undefined;
    }

    let map: MapLibre;

    try {
      map = new MapLibre({
        container: element,
        style: publicConfig.mapStyleUrl,
        center: [publicConfig.cityCenter.lng, publicConfig.cityCenter.lat],
        zoom: 12.5,
        attributionControl: { compact: true },
        cooperativeGestures: true,
      });
    } catch {
      // WebGL was there but refused: the caption under the empty frame still says what to do.
      return undefined;
    }

    map.addControl(new NavigationControl({ showCompass: false }), locale === 'ar' ? 'top-left' : 'top-right');
    map.on('error', (event) => {
      // A missing tile is not a broken map; only a style that never loads is.
      if (!map.isStyleLoaded() && event.error.message.includes('style')) {
        setFailed(true);
      }
    });

    for (const point of points) {
      const pin = document.createElement('a');

      pin.href = point.href;
      pin.title = point.title;
      pin.setAttribute('aria-label', point.exact ? point.title : `${point.title} (${t('browse.mapArea')})`);
      pin.className = point.exact ? 'awez-pin' : 'awez-pin awez-pin-area';
      pin.textContent = point.label;
      new Marker({ element: pin, anchor: 'bottom' }).setLngLat([point.lng, point.lat]).addTo(map);
    }

    if (points.length > 1) {
      const bounds = new LngLatBounds();

      for (const point of points) {
        bounds.extend([point.lng, point.lat]);
      }

      map.fitBounds(bounds, { padding: 48, maxZoom: 15, animate: false });
    } else if (points[0] !== undefined) {
      map.jumpTo({ center: [points[0].lng, points[0].lat], zoom: 15 });
    }

    return () => map.remove();
  }, [points, locale, t, failed]);

  if (failed) {
    return (
      <p role="status" className="rounded-lg bg-card p-4 text-sm text-muted">
        {t('browse.mapFailed')}
      </p>
    );
  }

  return (
    <figure className="flex flex-col gap-1.5">
      <div
        ref={container}
        role="region"
        aria-label={t('browse.mapHint')}
        className="h-80 overflow-hidden rounded-xl bg-green-light lg:h-[28rem]"
      />
      <figcaption className="text-xs text-muted">
        {points.length === 0 ? t('browse.mapEmpty') : t('browse.mapHint')}
      </figcaption>
    </figure>
  );
}
