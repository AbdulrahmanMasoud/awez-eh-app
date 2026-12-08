import { createTranslator } from '@awez/i18n';
import type { Locale } from '@awez/i18n';
import { cairoHour } from '@awez/logic';
import { Bell, Search } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { CityPill } from './city-pill';

const noon = 12;

/** The demo's green header: the city, the name, notifications, the greeting, search and "ask". */
export function Hero({ locale, now }: { locale: Locale; now: Date }): ReactNode {
  const t = createTranslator(locale);
  const onGreen = 'focus-visible:outline-white';

  return (
    <header className="flex flex-col gap-4 rounded-b-hero bg-green px-4.5 pt-4.5 pb-6 text-white">
      <div className="flex items-center justify-between gap-2">
        <CityPill />
        <p className="text-xl font-bold">
          {t('app.name')}
          <span className="text-yellow">{t('app.mark')}</span>
        </p>
        <Link
          href="/me"
          aria-label={t('home.notifications')}
          className={`flex size-11 items-center justify-center rounded-full bg-white/15 ${onGreen}`}
        >
          <Bell aria-hidden="true" className="size-5.5" />
        </Link>
      </div>

      <div>
        <p className="text-sm text-green-mist">{t(cairoHour(now) < noon ? 'home.morning' : 'home.evening')}</p>
        <h1 className="text-2xl font-bold">{t('home.title')}</h1>
      </div>

      <form
        action="/search"
        role="search"
        className="flex min-h-14 items-center gap-2 rounded-2xl bg-card py-1.5 ps-2 pe-3.5 text-ink shadow-lg"
      >
        <button
          type="submit"
          aria-label={t('home.searchLabel')}
          className="flex size-11 shrink-0 items-center justify-center rounded-xl text-muted"
        >
          <Search aria-hidden="true" className="size-5.5" />
        </button>
        <input
          type="search"
          name="q"
          aria-label={t('home.searchLabel')}
          placeholder={t('home.searchPlaceholder')}
          enterKeyHint="search"
          autoComplete="off"
          className="min-h-11 min-w-0 flex-1 bg-transparent text-md outline-none placeholder:text-muted"
        />
      </form>

      <Link
        href="/requests"
        className={`flex items-center justify-between gap-3 rounded-md border border-dashed border-white/45 bg-white/10 px-3.5 py-3 ${onGreen}`}
      >
        <span>
          <strong className="block font-semibold">{t('home.askTitle')}</strong>
          <span className="block text-sm text-green-mist">{t('home.askSubtitle')}</span>
        </span>
        <span className="rounded-sm bg-yellow px-3.5 py-2.5 text-sm font-semibold whitespace-nowrap text-ink">
          {t('home.askAction')}
        </span>
      </Link>
    </header>
  );
}
