'use client';

import { useI18n } from '@awez/i18n/react';
import type { Pin } from '@awez/logic';
import { LocateFixed, MapPin } from 'lucide-react';
import dynamic from 'next/dynamic';
import { type ReactNode, useState } from 'react';

import { Skeleton } from '@/components/skeleton';
import { Button } from '@/components/ui/button';
import { ErrorNote } from '@/components/ui/notice';

const PinMap = dynamic(() => import('./pin-map'), { ssr: false, loading: () => <Skeleton className="h-64" /> });

/**
 * Where a listing is: a tap on the map, a dragged pin, or the device's location after the
 * resident asks for it. The pin is sent as it is; the API rounds what residents see of a home
 * (about 100 m), while a shop's address is public (`exact`).
 */
export function LocationPicker({
  label,
  value,
  onChange,
  error,
  exact = false,
  hint,
}: {
  label: string;
  value: Pin | null;
  onChange: (pin: Pin | null) => void;
  error?: string | undefined;
  exact?: boolean;
  hint?: string;
}): ReactNode {
  const { t, locale } = useI18n();
  const [locating, setLocating] = useState(false);
  const [denied, setDenied] = useState(false);

  function useMine(): void {
    if (!('geolocation' in navigator)) {
      setDenied(true);

      return;
    }

    setLocating(true);
    setDenied(false);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        onChange({ lat: position.coords.latitude, lng: position.coords.longitude });
      },
      () => {
        setLocating(false);
        setDenied(true);
      },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  }

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-medium">{label}</legend>
      <p className="text-xs text-muted">{hint ?? t(exact ? 'location.hintExact' : 'location.hint')}</p>
      <PinMap
        value={value}
        onChange={onChange}
        label={t('location.map')}
        failedText={t('browse.mapFailed')}
        rtl={locale === 'ar'}
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button look="outline" onClick={useMine} disabled={locating}>
          <LocateFixed aria-hidden="true" className="size-4" />
          {t(locating ? 'location.locating' : 'location.useMine')}
        </Button>
        {value === null ? null : (
          <>
            <span role="status" className="flex items-center gap-1 text-sm text-green-dark">
              <MapPin aria-hidden="true" className="size-4" />
              {t('location.set')}
            </span>
            <Button look="quiet" onClick={() => onChange(null)}>
              {t('location.clear')}
            </Button>
          </>
        )}
      </div>
      {denied ? <ErrorNote>{t('location.denied')}</ErrorNote> : null}
      {error ? <ErrorNote>{error}</ErrorNote> : null}
    </fieldset>
  );
}
