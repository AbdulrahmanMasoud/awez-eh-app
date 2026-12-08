'use client';

import { type Locale, locales } from '@awez/i18n';
import { useI18n } from '@awez/i18n/react';
import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import type { ReactNode } from 'react';

import { appRoute, jsonBody } from '@/lib/browser-api';

const names = { ar: 'account.arabic', en: 'account.english' } as const;

/** Arabic first; English is the resident's choice, remembered in a cookie the server reads. */
export function LanguageSwitch(): ReactNode {
  const { locale, t } = useI18n();
  const router = useRouter();

  const choose = useMutation({
    mutationFn: (chosen: Locale) => appRoute('/api/locale', locale, jsonBody({ locale: chosen })),
    // The server draws the page again in the new language and direction.
    onSuccess: () => router.refresh(),
  });

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 font-semibold">{t('account.language')}</legend>
      <div className="grid grid-cols-2 gap-2">
        {locales.map((option) => (
          <button
            key={option}
            type="button"
            lang={option}
            aria-pressed={option === locale}
            disabled={choose.isPending}
            onClick={() => choose.mutate(option)}
            className={`min-h-11 rounded-md border px-4 font-medium ${
              option === locale ? 'border-green bg-green-light text-green-dark' : 'border-line bg-card text-ink'
            }`}
          >
            {t(names[option])}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
