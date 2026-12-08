'use client';

import type { NotificationGroups } from '@awez/api';
import { useNotificationPreferences, useUpdateNotificationPreferences } from '@awez/api/react';
import type { MessageKey } from '@awez/i18n';
import { useT } from '@awez/i18n/react';
import { type ReactNode, useId } from 'react';

import { ErrorState, failureOf } from '@/components/error-state';
import { Skeleton } from '@/components/skeleton';
import { ErrorNote } from '@/components/ui/notice';
import { DevicePush } from '@/components/push/push-prompt';

type Group = keyof NotificationGroups;

/** The API's five groups, in its order. */
const groups: readonly { id: Group; title: MessageKey; body: MessageKey }[] = [
  { id: 'listings', title: 'prefs.listings.title', body: 'prefs.listings.body' },
  { id: 'requests', title: 'prefs.requests.title', body: 'prefs.requests.body' },
  { id: 'bookings', title: 'prefs.bookings.title', body: 'prefs.bookings.body' },
  { id: 'reviews', title: 'prefs.reviews.title', body: 'prefs.reviews.body' },
  { id: 'account', title: 'prefs.account.title', body: 'prefs.account.body' },
];

/** One switch per group. A change is sent at once; a refused one goes back and says why. */
export function NotificationSettings(): ReactNode {
  const t = useT();
  const preferences = useNotificationPreferences();
  const update = useUpdateNotificationPreferences();

  if (preferences.isPending) {
    return (
      <div aria-busy="true" className="flex flex-col gap-3">
        <span className="sr-only">{t('state.loading')}</span>
        {groups.map(({ id }) => (
          <Skeleton key={id} className="h-16" />
        ))}
      </div>
    );
  }

  if (preferences.isError) {
    return <ErrorState failure={failureOf(preferences.error)} onRetry={() => void preferences.refetch()} />;
  }

  return (
    <div className="flex flex-col gap-3">
      <DevicePush />
      <p className="text-muted">{t('prefs.intro')}</p>
      {update.isError ? <ErrorNote>{update.error.message || t('state.errorFallback')}</ErrorNote> : null}
      <ul className="divide-y divide-line overflow-hidden rounded-lg bg-card">
        {groups.map(({ id, title, body }) => (
          <li key={id}>
            <Toggle
              title={t(title)}
              body={t(body)}
              on={preferences.data.push?.[id] ?? false}
              onChange={(on) => update.mutate({ [id]: on })}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

function Toggle({
  title,
  body,
  on,
  onChange,
}: {
  title: string;
  body: string;
  on: boolean;
  onChange: (on: boolean) => void;
}): ReactNode {
  const id = useId();

  return (
    <label htmlFor={id} className="flex min-h-16 cursor-pointer items-center gap-4 px-4 py-3">
      <span className="flex flex-1 flex-col">
        <span id={`${id}-title`} className="font-medium">
          {title}
        </span>
        <span id={`${id}-body`} className="text-sm text-muted">
          {body}
        </span>
      </span>
      <input
        id={id}
        type="checkbox"
        role="switch"
        checked={on}
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-body`}
        onChange={(event) => onChange(event.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className="flex h-7 w-12 shrink-0 items-center rounded-full bg-muted p-0.5 transition-colors peer-checked:bg-green peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink peer-checked:[&>span]:translate-x-5 rtl:peer-checked:[&>span]:-translate-x-5"
      >
        <span className="size-6 rounded-full bg-white transition-transform" />
      </span>
    </label>
  );
}
