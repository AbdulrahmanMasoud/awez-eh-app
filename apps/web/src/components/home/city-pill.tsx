'use client';

import { useAppConfig } from '@awez/api';
import { useI18n } from '@awez/i18n/react';
import { MapPin } from 'lucide-react';
import type { ReactNode } from 'react';

/** The city the API serves. One city for now, so it is a label, not the demo's chooser. */
export function CityPill(): ReactNode {
  const { locale, t } = useI18n();
  const { data } = useAppConfig(locale);
  const name = (locale === 'ar' ? data?.city?.name_ar : data?.city?.name_en) ?? t('home.cityFallback');

  return (
    <p
      aria-label={t('home.cityLabel', { name })}
      className="flex min-h-11 items-center gap-2 rounded-full bg-white/15 px-4 text-sm font-medium"
    >
      <MapPin aria-hidden="true" className="size-4.5" />
      {name}
    </p>
  );
}
