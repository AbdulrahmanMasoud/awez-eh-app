'use client';

import { useAppConfig } from '@awez/api/react';
import { useI18n } from '@awez/i18n/react';
import { formatBadge, formatPhone } from '@awez/logic';
import {
  Bell,
  BellRing,
  CalendarDays,
  ChevronLeft,
  ClipboardList,
  FileText,
  Heart,
  Info,
  LayoutList,
  LogOut,
  type LucideIcon,
  MessageCircle,
  Sparkles,
  UserRound,
  UserRoundPen,
  UserX,
  Wrench,
} from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { localeOf } from '@/components/bookings/booking-card';
import { ErrorState, failureOf } from '@/components/error-state';
import { InstallCard } from '@/components/install/install-card';
import { Skeleton } from '@/components/skeleton';
import { LinkButton } from '@/components/ui/button';
import { ErrorNote } from '@/components/ui/notice';
import { useSession, useSignOut } from '@/lib/session';

import { Avatar } from './avatar';
import { DeleteAccount } from './delete-account';

/**
 * The demo's account screen with what the API has so far: who is signed in, the settings, and
 * the ways out. Counters and menus of later steps arrive with those steps.
 */
export function AccountPanel(): ReactNode {
  const { locale, t } = useI18n();
  const session = useSession();
  const config = useAppConfig(locale);
  const signOut = useSignOut();

  if (session.isPending) {
    return (
      <div aria-busy="true" className="flex flex-col gap-3 rounded-lg bg-card p-5">
        <span className="sr-only">{t('state.loading')}</span>
        <Skeleton className="size-15 rounded-full" />
        <Skeleton className="h-5 w-1/2" />
        <Skeleton className="h-11" />
      </div>
    );
  }

  if (session.isError) {
    return <ErrorState failure={failureOf(session.error)} onRetry={() => void session.refetch()} />;
  }

  const account = session.data.user;
  const support = config.data?.support?.whatsapp_url;

  return (
    <div className="flex flex-col gap-4">
      {account === null ? (
        <div className="flex flex-col items-center gap-2 rounded-lg bg-card p-6 text-center">
          <UserRound aria-hidden="true" className="size-11 text-green" strokeWidth={1.6} />
          <h2 className="text-lg font-bold">{t('account.signedOutTitle')}</h2>
          <p className="text-muted">{t('account.signedOutBody')}</p>
          <LinkButton href="/sign-in" className="mt-2 w-full">
            {t('account.signIn')}
          </LinkButton>
        </div>
      ) : (
        <>
          <div className="flex items-center gap-4 rounded-lg bg-card p-5">
            <Avatar
              name={account.name ?? ''}
              url={account.avatar_url}
              label={t('account.photoOf', { name: account.name ?? '' })}
            />
            <div className="flex min-w-0 flex-col items-start gap-1">
              <p className="max-w-full truncate text-lg font-bold">{account.name}</p>
              {account.needs_phone === false && account.phone ? (
                <>
                  <p dir="ltr" className="text-muted">
                    {formatPhone(account.phone)}
                  </p>
                  <span className="rounded-full bg-green-light px-2.5 py-0.5 text-xs font-medium text-green-dark">
                    {t('account.phoneConfirmed')}
                  </span>
                </>
              ) : (
                <p className="max-w-full truncate text-muted">{account.email}</p>
              )}
            </div>
          </div>
          {account.needs_phone === true ? (
            <div className="flex flex-col gap-2 rounded-lg bg-gold-light p-5">
              <h2 className="font-bold">{t('account.phoneMissingTitle')}</h2>
              <p className="text-sm">{t('account.phoneMissingBody')}</p>
              <LinkButton href="/me/phone" className="mt-1">
                {t('account.confirmPhone')}
              </LinkButton>
            </div>
          ) : null}
          <Menu title={t('account.myAccount')}>
            <MenuLink
              href="/notifications"
              icon={BellRing}
              label={t('account.menuInbox')}
              badge={formatBadge(account.unread_notifications ?? 0, localeOf(locale))}
              name={
                account.unread_notifications
                  ? t('notifications.bell', { count: account.unread_notifications })
                  : undefined
              }
            />
            <MenuLink href="/me/profile" icon={UserRoundPen} label={t('account.menuProfile')} />
            <MenuLink href="/me/listings" icon={LayoutList} label={t('account.menuListings')} />
            <MenuLink href="/requests?tab=mine" icon={ClipboardList} label={t('account.menuRequests')} />
            <MenuLink href="/bookings" icon={CalendarDays} label={t('account.menuBookings')} />
            <MenuLink href="/me/provider" icon={Wrench} label={t('account.menuProvider')} />
            <MenuLink href="/me/settings/notifications" icon={Bell} label={t('account.menuNotifications')} />
            <MenuLink href="/me/favorites" icon={Heart} label={t('account.menuFavorites')} />
            <MenuLink href="/me/blocks" icon={UserX} label={t('account.menuBlocks')} />
          </Menu>
        </>
      )}
      <InstallCard />
      <Menu title={t('account.settings')}>
        <MenuLink href="/welcome" icon={Sparkles} label={t('account.menuWelcome')} />
        {support ? <MenuLink href={support} icon={MessageCircle} label={t('account.menuSupport')} external /> : null}
        <MenuLink href="/about" icon={Info} label={t('account.menuAbout')} />
        <MenuLink href="/privacy" icon={FileText} label={t('account.menuLegal')} />
      </Menu>
      {account === null ? null : (
        <>
          {signOut.isError ? <ErrorNote>{signOut.error.message || t('state.errorFallback')}</ErrorNote> : null}
          <div className="divide-y divide-line overflow-hidden rounded-lg bg-card">
            <button
              type="button"
              disabled={signOut.isPending}
              onClick={() => signOut.mutate()}
              className="flex min-h-13 w-full items-center gap-3 px-4 text-start font-medium disabled:opacity-60"
            >
              <span className="flex size-9 items-center justify-center rounded-full bg-green-light text-green">
                <LogOut aria-hidden="true" className="size-5" />
              </span>
              {t('account.signOut')}
            </button>
            <DeleteAccount />
          </div>
        </>
      )}
    </div>
  );
}

function Menu({ title, children }: { title: string; children: ReactNode }): ReactNode {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="px-1 text-sm font-semibold text-muted">{title}</h2>
      <div className="divide-y divide-line overflow-hidden rounded-lg bg-card">{children}</div>
    </section>
  );
}

function MenuLink({
  href,
  icon: Icon,
  label,
  external = false,
  badge = null,
  name,
}: {
  href: string;
  icon: LucideIcon;
  label: string;
  external?: boolean;
  /** A count beside the label (shown, not read: `name` says it). */
  badge?: string | null;
  /** The link's name when the label alone does not say everything. */
  name?: string | undefined;
}): ReactNode {
  const className = 'flex min-h-13 items-center gap-3 px-4 font-medium';
  const content = (
    <>
      <span className="flex size-9 items-center justify-center rounded-full bg-green-light text-green">
        <Icon aria-hidden="true" className="size-5" />
      </span>
      <span className="flex-1">{label}</span>
      {badge === null ? null : (
        <span
          aria-hidden="true"
          className="flex h-6 min-w-6 items-center justify-center rounded-full bg-green px-1.5 text-xs font-bold text-white"
        >
          {badge}
        </span>
      )}
      {/* Points onward: left in Arabic, right in English (turned on a span, not on the SVG). */}
      <span aria-hidden="true" className="flex text-muted ltr:rotate-180">
        <ChevronLeft className="size-5" />
      </span>
    </>
  );

  return external ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {content}
    </a>
  ) : (
    <Link href={href} aria-label={name} className={className}>
      {content}
    </Link>
  );
}
