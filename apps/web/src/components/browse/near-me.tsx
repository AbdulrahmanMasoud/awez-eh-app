'use client';

import { useI18n } from '@awez/i18n/react';
import { roundCoordinate } from '@awez/logic';
import { LocateFixed, X } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type ReactNode, useState } from 'react';

import { Button } from '@/components/ui/button';
import { listHref } from '@/lib/browse/filters';

type Step = 'idle' | 'explain' | 'asking' | 'denied' | 'failed';

/**
 * "Near me": first says why the position is wanted, then asks the browser. The position is
 * rounded to about 100 m and goes into the address, so the list is drawn by the server in the
 * nearest order; it is kept nowhere else.
 */
export function NearMe({
  path,
  values,
  near,
}: {
  path: string;
  values: Readonly<Record<string, string>>;
  near: boolean;
}): ReactNode {
  const { t } = useI18n();
  const router = useRouter();
  const [step, setStep] = useState<Step>('idle');

  if (near) {
    return (
      <p className="flex items-center gap-2 rounded-full bg-green-light py-1 ps-3 pe-1 text-sm font-semibold text-green-dark">
        <LocateFixed aria-hidden="true" className="size-4" />
        {t('browse.nearMeOn')}
        <Link
          href={listHref(path, values, { lat: undefined, lng: undefined, sort: undefined })}
          aria-label={t('browse.nearMeOff')}
          className="flex size-9 items-center justify-center rounded-full hover:bg-card"
        >
          <X aria-hidden="true" className="size-4" />
        </Link>
      </p>
    );
  }

  function locate(): void {
    if (!('geolocation' in navigator)) {
      setStep('failed');

      return;
    }

    setStep('asking');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        router.push(
          listHref(path, values, {
            lat: String(roundCoordinate(coords.latitude)),
            lng: String(roundCoordinate(coords.longitude)),
            sort: 'nearest',
          }),
        ),
      (error) => setStep(error.code === error.PERMISSION_DENIED ? 'denied' : 'failed'),
      { enableHighAccuracy: false, timeout: 15_000, maximumAge: 300_000 },
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        aria-expanded={step !== 'idle'}
        onClick={() => setStep(step === 'idle' ? 'explain' : 'idle')}
        className="flex min-h-11 items-center gap-2 self-start rounded-full border border-line bg-card px-4 text-sm font-medium"
      >
        <LocateFixed aria-hidden="true" className="size-4 text-green" />
        {t('browse.nearMe')}
      </button>
      {step !== 'idle' && (
        <div className="flex flex-col gap-3 rounded-lg bg-card p-4" role="region" aria-label={t('browse.nearMe')}>
          <p className="text-sm text-muted">{t('browse.nearMeWhy')}</p>
          {step === 'denied' || step === 'failed' ? (
            <p role="alert" className="text-sm text-danger">
              {t(step === 'denied' ? 'browse.nearMeDenied' : 'browse.nearMeFailed')}
            </p>
          ) : null}
          <Button onClick={locate} disabled={step === 'asking'} className="self-start">
            {t(step === 'asking' ? 'browse.nearMeAsking' : 'browse.nearMeAllow')}
          </Button>
        </div>
      )}
    </div>
  );
}
