import { type Locale, createTranslator } from '@awez/i18n';
import { ChevronRight, List, MapIcon, Search, SlidersHorizontal } from 'lucide-react';
import Link from 'next/link';
import { type ReactNode, Suspense } from 'react';

import { ErrorState } from '@/components/error-state';
import { Skeleton } from '@/components/skeleton';
import { LinkButton, buttonClass } from '@/components/ui/button';
import { type Area, areas } from '@/lib/browse/areas';
import { type ListState, listHref } from '@/lib/browse/filters';

import { type AreaSetup, type Field, type Point } from './area-config';
import { MapIsland } from './map-island';
import { NearMe } from './near-me';

export interface ListScreenProps {
  readonly area: Area;
  readonly state: ListState;
  readonly setup: AreaSetup;
  readonly locale: Locale;
  readonly signedIn: boolean;
  /** The list's own address: the area, or one of its district pages. */
  readonly path: string;
  readonly title: string;
  /** A district page fixes its district: the filter is not offered there. */
  readonly fixed?: readonly string[];
}

const chip = 'flex min-h-10 shrink-0 items-center rounded-full border px-4 text-sm whitespace-nowrap';

/**
 * A list of one area, drawn on the server from its address: the filters are a plain form and
 * links, so it works before (and without) any script; only "near me" and the map need one.
 */
export function ListScreen(props: ListScreenProps): ReactNode {
  const { area, state, setup, locale, path, title } = props;
  const t = createTranslator(locale);
  const fixed = new Set(props.fixed ?? []);
  const fields = setup.fields.filter((field) => !fixed.has(field.name));
  const active = state.values[setup.chipName];

  return (
    <>
      <header className="flex items-center gap-2 px-3 pt-3">
        <Link href="/" aria-label={t('state.back')} className="flex size-11 items-center justify-center rounded-full">
          <span aria-hidden="true" className="flex ltr:rotate-180">
            <ChevronRight className="size-6" />
          </span>
        </Link>
        <h1 className="flex-1 text-lg font-bold">{title}</h1>
        <Link
          href={listHref(path, state.values, { view: state.view === 'map' ? undefined : 'map' })}
          className="flex min-h-11 items-center gap-1.5 rounded-full bg-card px-4 text-sm font-medium shadow-sm"
        >
          {state.view === 'map' ? (
            <List aria-hidden="true" className="size-4.5" />
          ) : (
            <MapIcon aria-hidden="true" className="size-4.5" />
          )}
          {t(state.view === 'map' ? 'browse.list' : 'browse.map')}
        </Link>
      </header>

      <div className="flex flex-col gap-3 px-4.5 pt-3">
        <form
          // Uncontrolled fields keep their first value across a client navigation: a new key
          // for each address draws them again from it.
          key={formKey(state.values)}
          action={path}
          role="search"
          className="flex min-h-12 items-center gap-2 rounded-xl bg-card ps-2 pe-3 shadow-sm"
        >
          <Hidden values={state.values} except={['q', 'cursor']} />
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
            defaultValue={state.values.q ?? ''}
            aria-label={t('browse.searchIn', { area: title })}
            placeholder={t('browse.searchIn', { area: title })}
            enterKeyHint="search"
            maxLength={100}
            className="min-h-11 min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted"
          />
        </form>

        {setup.chips.length > 0 && !fixed.has(setup.chipName) ? (
          <nav
            aria-label={t('home.quick.label')}
            className="-mx-4.5 flex gap-2 overflow-x-auto px-4.5 pb-1 [scrollbar-width:none]"
          >
            <ChipLink href={listHref(path, state.values, { [setup.chipName]: undefined })} on={active === undefined}>
              {t('browse.all')}
            </ChipLink>
            {setup.chips.map((entry) => (
              <ChipLink
                key={entry.value}
                href={listHref(path, state.values, { [entry.name]: entry.value })}
                on={active === entry.value}
              >
                {entry.label}
              </ChipLink>
            ))}
          </nav>
        ) : null}

        <div className="flex flex-wrap items-start justify-between gap-2">
          <NearMe path={path} values={state.values} near={state.near} />
          <Filters {...props} fields={fields} />
        </div>

        {setup.failure !== null ? (
          <p role="alert" className="text-sm text-danger">
            {setup.failure.message || t('state.errorFallback')}
          </p>
        ) : null}
      </div>

      <Suspense key={JSON.stringify(state.values)} fallback={<ListSkeleton grid={setup.grid} locale={locale} />}>
        <Results {...props} />
      </Suspense>

      {setup.districts.length > 0 && !fixed.has('district_id') ? (
        <nav aria-labelledby="by-district" className="flex flex-col gap-2 px-4.5 pt-8">
          <h2 id="by-district" className="font-bold">
            {t('browse.byDistrict')}
          </h2>
          <ul className="flex flex-wrap gap-2">
            {setup.districts.map((district) => (
              <li key={district.value}>
                <Link
                  href={`${areas[area].path}/district/${district.value}`}
                  className="flex min-h-10 items-center rounded-full bg-card px-3.5 text-sm"
                >
                  {district.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
    </>
  );
}

function ChipLink({ href, on, children }: { href: string; on: boolean; children: ReactNode }): ReactNode {
  return (
    <Link
      href={href}
      aria-current={on ? 'true' : undefined}
      className={`${chip} ${on ? 'border-green bg-green text-white' : 'border-line bg-card text-ink'}`}
    >
      {children}
    </Link>
  );
}

function Hidden({
  values,
  except,
}: {
  values: Readonly<Record<string, string>>;
  except: readonly string[];
}): ReactNode {
  return Object.entries(values)
    .filter(([name]) => !except.includes(name))
    .map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />);
}

function formKey(values: Readonly<Record<string, string>>): string {
  return new URLSearchParams(Object.entries(values)).toString();
}

const input = 'min-h-11 w-full rounded-md border border-line bg-card px-3 text-md';

/** The filter and sort form: a disclosure, opened when something is chosen. */
function Filters({ path, state, setup, locale, fields }: ListScreenProps & { fields: readonly Field[] }): ReactNode {
  const t = createTranslator(locale);
  const sorts = [...(state.values.q ? ['relevance'] : []), ...setup.sorts, ...(state.near ? ['nearest'] : [])];
  const kept = ['q', 'lat', 'lng', 'view'];

  return (
    <details className="group w-full rounded-lg bg-card sm:w-auto sm:min-w-80" open={false}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-4 text-sm font-medium">
        <SlidersHorizontal aria-hidden="true" className="size-4.5 text-green" />
        {t('browse.filters')}
      </summary>
      <form key={formKey(state.values)} action={path} className="grid grid-cols-2 gap-3 border-t border-line p-4">
        {Object.entries(state.values)
          .filter(([name]) => kept.includes(name))
          .map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}
        <label className="col-span-2 flex flex-col gap-1 text-sm font-medium">
          {t('browse.sort')}
          <select name="sort" defaultValue={state.values.sort ?? ''} className={input}>
            <option value="">{t(`browse.sortOptions.${(sorts[0] ?? 'newest') as 'newest'}`)}</option>
            {sorts.slice(1).map((sort) => (
              <option key={sort} value={sort}>
                {t(`browse.sortOptions.${sort as 'newest'}`)}
              </option>
            ))}
          </select>
        </label>
        {fields.map((field) =>
          field.kind === 'flag' ? (
            <label key={field.name} className="col-span-2 flex min-h-11 items-center gap-3 text-sm font-medium">
              <input
                type="checkbox"
                name={field.name}
                value="true"
                defaultChecked={state.values[field.name] === 'true'}
                className="size-5 accent-green"
              />
              {t(field.label)}
            </label>
          ) : field.kind === 'number' ? (
            <label key={field.name} className="flex flex-col gap-1 text-sm font-medium">
              {t(field.label)}
              <input
                type="text"
                name={field.name}
                inputMode="numeric"
                pattern="[0-9]*"
                defaultValue={state.values[field.name] ?? ''}
                className={input}
              />
            </label>
          ) : (
            <label key={field.name} className="col-span-2 flex flex-col gap-1 text-sm font-medium">
              {t(field.label)}
              <select name={field.name} defaultValue={state.values[field.name] ?? ''} className={input}>
                <option value="">{field.name === 'district_id' ? t('browse.allDistricts') : t('browse.any')}</option>
                {field.choices.map((choice) => (
                  <option key={choice.value} value={choice.value}>
                    {choice.label}
                  </option>
                ))}
              </select>
            </label>
          ),
        )}
        <button type="submit" className={buttonClass('primary')}>
          {t('browse.apply')}
        </button>
        <Link href={path} className={buttonClass('outline')}>
          {t('browse.clear')}
        </Link>
      </form>
    </details>
  );
}

export function ListSkeleton({ grid, locale }: { grid: boolean; locale: Locale }): ReactNode {
  return (
    <div aria-busy="true" className={`grid gap-3 px-4.5 pt-4 ${grid ? 'grid-cols-2' : ''}`}>
      <span className="sr-only">{createTranslator(locale)('state.loading')}</span>
      {Array.from({ length: 6 }, (_, index) => (
        <Skeleton key={index} className={grid ? 'h-56 rounded-xl' : 'h-24 rounded-xl'} />
      ))}
    </div>
  );
}

async function Results({ area, state, setup, locale, signedIn, path }: ListScreenProps): Promise<ReactNode> {
  const t = createTranslator(locale);
  const answer = await setup.load(state.query);

  if (!answer.ok) {
    return (
      <div className="px-4.5 pt-4">
        <ErrorState failure={answer.failure} />
      </div>
    );
  }

  const { rows, next, hint } = answer.value;

  if (rows.length === 0) {
    return (
      <section className="mx-4.5 mt-4 flex flex-col items-center gap-3 rounded-lg bg-card p-6 text-center">
        <h2 className="text-lg font-bold">{t('browse.emptyTitle')}</h2>
        {hint ? <p className="text-muted">{hint}</p> : null}
        <p className="text-muted">{t('browse.emptyBody')}</p>
        <div className="flex flex-wrap justify-center gap-2">
          {state.filtered ? (
            <LinkButton href={path} look="outline">
              {t('browse.clear')}
            </LinkButton>
          ) : null}
          <LinkButton href="/requests">{t('browse.writeRequest')}</LinkButton>
        </div>
      </section>
    );
  }

  const context = { locale, signedIn, labels: setup.labels };
  const points = rows.map((row) => setup.point(row, locale)).filter((point): point is Point => point !== null);

  return (
    <section aria-label={areas[area].path} className="flex flex-col gap-3 px-4.5 pt-4">
      {hint ? <p className="text-sm text-muted">{hint}</p> : null}
      {state.view === 'map' ? <MapIsland points={points} /> : null}
      <ul className={`grid gap-3 ${setup.grid ? 'grid-cols-2' : ''}`}>
        {rows.map((row, index) => (
          // The API's ids are unique; the index only guards a row without one.
          <li key={(row as { id?: string }).id ?? index} className="flex flex-col">
            {setup.card(row, context)}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap justify-center gap-2 pt-2">
        {state.values.cursor ? (
          <LinkButton href={listHref(path, state.values)} look="outline">
            {t('browse.first')}
          </LinkButton>
        ) : null}
        {next ? (
          <LinkButton href={listHref(path, state.values, { cursor: next })} look="outline">
            {t('browse.next')}
          </LinkButton>
        ) : null}
      </div>
    </section>
  );
}
