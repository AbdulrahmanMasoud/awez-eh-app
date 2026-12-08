import { type Locale, createTranslator } from '@awez/i18n';
import { formatBadge } from '@awez/logic';
import { Bell } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { serverApi } from '@/server/api';
import { sessionToken } from '@/server/session';

/**
 * The home header's bell, to the notifications, with how many are unread. Drawn on the server,
 * so the public home page carries no script for it.
 */
export function BellLink({ locale, unread = 0 }: { locale: Locale; unread?: number }): ReactNode {
  const t = createTranslator(locale);
  const badge = formatBadge(unread, locale);

  return (
    <Link
      href="/notifications"
      className="relative flex size-11 items-center justify-center rounded-full bg-white/15 focus-visible:outline-white"
    >
      <Bell aria-hidden="true" className="size-5.5" />
      <span className="sr-only">{t('notifications.title')}</span>{' '}
      {badge === null ? null : (
        <span className="absolute -end-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-yellow px-1 text-xs font-bold text-ink">
          {badge}
          <span className="sr-only"> {t('notifications.unread')}</span>
        </span>
      )}
    </Link>
  );
}

/** The bell with the signed-in visitor's count, read from the API; a guest's bell has none. */
export async function BellWithCount({ locale }: { locale: Locale }): Promise<ReactNode> {
  const token = await sessionToken();

  if (token === null) {
    return <BellLink locale={locale} />;
  }

  const answer = await serverApi({ token, locale })
    .GET('/api/v1/me')
    .catch(() => null);

  return <BellLink locale={locale} unread={answer?.data?.data?.unread_notifications ?? 0} />;
}
