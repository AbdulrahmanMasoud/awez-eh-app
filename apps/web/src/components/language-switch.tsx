'use client';

import { type Locale, locales } from '@awez/i18n';
import { useI18n } from '@awez/i18n/react';
import { useRouter } from 'next/navigation';
import { type ReactNode, useState, useTransition } from 'react';

import { appRoute, jsonBody } from '@/lib/app-route';

const names = { ar: 'account.arabic', en: 'account.english' } as const;

/**
 * Arabic first; English is the resident's choice, remembered in a cookie the server reads.
 * `beforeChange` runs first and may refuse by throwing: the account screen uses it to change
 * the language of the account's notifications with the site's.
 */
export function LanguageSwitch({ beforeChange }: { beforeChange?: (chosen: Locale) => Promise<unknown> }): ReactNode {
  const { locale, t } = useI18n();
  const router = useRouter();
  const [changing, startChange] = useTransition();
  const [failed, setFailed] = useState(false);

  function choose(chosen: Locale): void {
    startChange(async () => {
      try {
        await beforeChange?.(chosen);
        await appRoute('/api/locale', locale, jsonBody({ locale: chosen }));
        setFailed(false);
        // The server draws the page again in the new language and direction.
        router.refresh();
      } catch {
        setFailed(true);
      }
    });
  }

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
            disabled={changing}
            onClick={() => choose(option)}
            className={`min-h-11 rounded-md border px-4 font-medium ${
              option === locale ? 'border-green bg-green-light text-green-dark' : 'border-line bg-card text-ink'
            }`}
          >
            {t(names[option])}
          </button>
        ))}
      </div>
      {failed ? (
        <p role="alert" className="text-sm text-danger">
          {t('state.errorFallback')}
        </p>
      ) : null}
    </fieldset>
  );
}
