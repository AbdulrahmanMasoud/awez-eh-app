'use client';

import type { Suggestion } from '@awez/api';
import { useI18n } from '@awez/i18n/react';
import { Clock, Search } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type FormEvent, type KeyboardEvent, type ReactNode, useEffect, useId, useRef, useState } from 'react';

import { clearRecent, rememberSearch, useRecent } from '@/lib/browse/recent';

const WAIT_MS = 250;

/** Where a suggestion leads: the list with that filter, or the page itself. */
export function suggestionHref(suggestion: Suggestion): string {
  const id = suggestion.id ?? '';

  switch (suggestion.type) {
    case 'trade':
      return `/services?trade_id=${id}`;
    case 'place_category':
      return `/places?category_id=${id}`;
    case 'district':
      return `/places/district/${id}`;
    case 'place':
      return `/places/${id}`;
    case 'provider':
      return `/services/${id}`;
    default:
      return `/search?q=${encodeURIComponent(suggestion.text ?? '')}`;
  }
}

/**
 * The search field of `/search`: a plain GET form (it works before any script), and with the
 * script, the API's suggestions under it as a combobox, and the device's last searches.
 */
export function SearchBox({ term }: { term: string }): ReactNode {
  const { locale, t } = useI18n();
  const router = useRouter();
  const listId = useId();
  const [value, setValue] = useState(term);
  const [suggestions, setSuggestions] = useState<readonly Suggestion[]>([]);
  const [active, setActive] = useState(-1);
  const recent = useRecent();
  const lastAsked = useRef('');
  const query = value.trim();
  const asking = query.length >= 2 && query !== term;

  useEffect(() => {
    if (term) {
      rememberSearch(term);
    }
  }, [term]);

  useEffect(() => {
    if (!asking) {
      return undefined;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => {
      lastAsked.current = query;
      void import('@/lib/browse/actions')
        .then(({ suggest }) => suggest(locale, query, controller.signal))
        .then((rows) => {
          if (lastAsked.current === query) {
            setSuggestions(rows.slice(0, 8));
            setActive(-1);
          }
        })
        // Suggestions are a help: when they fail, the search itself still works.
        .catch(() => setSuggestions([]));
    }, WAIT_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, asking, locale]);

  const shown = asking ? suggestions : [];

  function submit(event: FormEvent<HTMLFormElement>): void {
    const chosen = shown[active];

    if (chosen !== undefined) {
      event.preventDefault();
      router.push(suggestionHref(chosen));
    }
  }

  function move(event: KeyboardEvent<HTMLInputElement>): void {
    if (shown.length === 0) {
      return;
    }

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;

      // -1 is the field itself: the arrows go round the list through it.
      setActive((current) => {
        const next = current + step;

        return next >= shown.length ? -1 : next < -1 ? shown.length - 1 : next;
      });
    } else if (event.key === 'Escape') {
      setSuggestions([]);
    }
  }

  const open = shown.length > 0;

  return (
    <div className="flex flex-col gap-4">
      <form action="/search" role="search" onSubmit={submit} className="relative">
        <div className="flex min-h-13 items-center gap-2 rounded-xl border border-line bg-card ps-2 pe-3">
          <button
            type="submit"
            aria-label={t('search.submit')}
            className="flex size-10 items-center justify-center text-muted"
          >
            <Search aria-hidden="true" className="size-5" />
          </button>
          <input
            type="search"
            name="q"
            role="combobox"
            aria-label={t('search.title')}
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            onKeyDown={move}
            placeholder={t('search.placeholder')}
            enterKeyHint="search"
            autoComplete="off"
            maxLength={100}
            // The page is a search page: the field is what the resident came for.
            autoFocus={!term}
            className="min-h-11 min-w-0 flex-1 bg-transparent text-md outline-none placeholder:text-muted"
          />
        </div>
        <ul
          id={listId}
          role="listbox"
          aria-label={t('search.suggestions')}
          hidden={!open}
          className="absolute inset-x-0 top-full z-30 mt-1 overflow-hidden rounded-xl bg-card shadow-lg"
        >
          {shown.map((suggestion, index) => (
            <li
              key={`${suggestion.type ?? ''}-${suggestion.id ?? index}`}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === active}
              className={index === active ? 'bg-green-light' : ''}
            >
              <Link
                href={suggestionHref(suggestion)}
                className="flex min-h-12 items-center justify-between gap-3 px-4"
                tabIndex={-1}
              >
                <span>{suggestion.text}</span>
                {suggestion.type ? (
                  <span className="text-xs text-muted">
                    {t(`search.suggestionTypes.${suggestion.type as 'trade'}`)}
                  </span>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      </form>

      {!term && recent.length > 0 ? (
        <section aria-labelledby="recent" className="flex flex-col gap-1">
          <div className="flex items-center justify-between">
            <h2 id="recent" className="font-bold">
              {t('search.recent')}
            </h2>
            <button type="button" onClick={clearRecent} className="min-h-11 px-2 text-sm font-semibold text-green">
              {t('search.clearRecent')}
            </button>
          </div>
          <ul className="flex flex-col">
            {recent.map((entry) => (
              <li key={entry}>
                <Link
                  href={`/search?q=${encodeURIComponent(entry)}`}
                  className="flex min-h-11 items-center gap-3 border-b border-line"
                >
                  <Clock aria-hidden="true" className="size-4.5 text-muted" />
                  <span className="flex-1">{entry}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
