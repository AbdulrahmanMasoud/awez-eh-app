import { type Locale, createTranslator } from '@awez/i18n';
import { MapPin } from 'lucide-react';
import type { ReactNode } from 'react';

import { loadHome } from '@/server/home';

/** The city the API serves. One city for now, so it is a label, not the demo's chooser. */
export function CityName({ locale, name }: { locale: Locale; name?: string | undefined }): ReactNode {
  const t = createTranslator(locale);
  const shown = name ?? t('home.cityFallback');

  return (
    <p
      aria-label={t('home.cityLabel', { name: shown })}
      className="flex min-h-11 items-center gap-2 rounded-full bg-white/15 px-4 text-sm font-medium"
    >
      <MapPin aria-hidden="true" className="size-4.5" />
      {shown}
    </p>
  );
}

export async function CityPill({ locale }: { locale: Locale }): Promise<ReactNode> {
  const home = await loadHome(locale);
  const city = home.ok ? home.config.city : undefined;

  return <CityName locale={locale} name={locale === 'ar' ? city?.name_ar : city?.name_en} />;
}
