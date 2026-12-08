'use client';

import 'maplibre-gl/dist/maplibre-gl.css';

import type { Pin } from '@awez/logic';
import { colors } from '@awez/tokens';
import { Map as MapLibre, Marker, NavigationControl, setWorkerUrl } from 'maplibre-gl';
import { type ReactNode, useEffect, useRef, useState } from 'react';

import { publicConfig } from '@/config';

setWorkerUrl(new URL('maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url).href);

function canDrawMaps(): boolean {
  try {
    return document.createElement('canvas').getContext('webgl2') !== null;
  } catch {
    return false;
  }
}

/**
 * The map of a location picker: a tap puts the pin, the pin can be dragged. Loaded only when
 * a form with a location opens (`next/dynamic`), like the lists' map.
 */
export default function PinMap({
  value,
  onChange,
  label,
  failedText,
  rtl,
}: {
  value: Pin | null;
  onChange: (pin: Pin) => void;
  label: string;
  failedText: string;
  rtl: boolean;
}): ReactNode {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibre | null>(null);
  const marker = useRef<Marker | null>(null);
  const change = useRef(onChange);
  const [failed] = useState(() => !canDrawMaps());

  useEffect(() => {
    change.current = onChange;
  });

  useEffect(() => {
    const element = container.current;

    if (element === null || failed) {
      return undefined;
    }

    const start = value ?? publicConfig.cityCenter;
    let drawn: MapLibre;

    try {
      drawn = new MapLibre({
        container: element,
        style: publicConfig.mapStyleUrl,
        center: [start.lng, start.lat],
        zoom: value === null ? 13 : 16,
        attributionControl: { compact: true },
        cooperativeGestures: true,
      });
    } catch {
      return undefined;
    }

    map.current = drawn;
    drawn.addControl(new NavigationControl({ showCompass: false }), rtl ? 'top-left' : 'top-right');
    drawn.on('click', (event) => change.current({ lat: event.lngLat.lat, lng: event.lngLat.lng }));

    return () => {
      marker.current = null;
      map.current = null;
      drawn.remove();
    };
    // The map is made once; the pin follows `value` below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [failed, rtl]);

  useEffect(() => {
    const drawn = map.current;

    if (drawn === null) {
      return;
    }

    if (value === null) {
      marker.current?.remove();
      marker.current = null;

      return;
    }

    if (marker.current === null) {
      const pin = new Marker({ draggable: true, color: colors.green }).setLngLat([value.lng, value.lat]).addTo(drawn);

      pin.on('dragend', () => {
        const at = pin.getLngLat();

        change.current({ lat: at.lat, lng: at.lng });
      });
      marker.current = pin;
    } else {
      marker.current.setLngLat([value.lng, value.lat]);
    }

    if (!drawn.getBounds().contains([value.lng, value.lat])) {
      drawn.jumpTo({ center: [value.lng, value.lat], zoom: Math.max(drawn.getZoom(), 15) });
    }
  }, [value]);

  if (failed) {
    return (
      <p role="status" className="rounded-lg bg-card p-4 text-sm text-muted">
        {failedText}
      </p>
    );
  }

  return (
    <div
      ref={container}
      role="region"
      aria-label={label}
      className="h-64 overflow-hidden rounded-lg bg-green-light lg:h-80"
    />
  );
}
