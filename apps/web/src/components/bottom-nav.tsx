'use client';

import type { MessageKey } from '@awez/i18n';
import { useT } from '@awez/i18n/react';
import { House, LayoutGrid, List, type LucideIcon, Plus, User } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

interface Place {
  readonly href: string;
  readonly label: MessageKey;
  readonly icon: LucideIcon;
}

/** The demo's five places; the middle one is the yellow add button. */
const places: readonly Place[] = [
  { href: '/', label: 'nav.home', icon: House },
  { href: '/categories', label: 'nav.categories', icon: LayoutGrid },
  { href: '/add', label: 'nav.add', icon: Plus },
  { href: '/requests', label: 'nav.requests', icon: List },
  { href: '/me', label: 'nav.account', icon: User },
];

/** The demo's full-screen flows: no navigation until the resident is through them. */
const withoutNav = ['/sign-in', '/welcome'];

function isCurrent(pathname: string, href: string): boolean {
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
}

export function BottomNav(): ReactNode {
  const t = useT();
  const pathname = usePathname();

  if (withoutNav.includes(pathname)) {
    return null;
  }

  return (
    <nav aria-label={t('nav.label')} className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-card">
      <ul className="mx-auto grid w-full max-w-xl grid-cols-5 items-end px-2 pt-2 pb-[max(--spacing(3),env(safe-area-inset-bottom))]">
        {places.map(({ href, label, icon: Icon }) => {
          const current = isCurrent(pathname, href);
          const add = href === '/add';

          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={current ? 'page' : undefined}
                className={`flex min-h-13 flex-col items-center justify-center gap-1 rounded-md text-xs ${
                  add ? 'font-semibold text-ink' : current ? 'font-semibold text-green' : 'text-muted'
                }`}
              >
                {add ? (
                  <span className="-mt-8 flex size-14 items-center justify-center rounded-full border-4 border-card bg-yellow text-ink shadow-lg">
                    <Icon aria-hidden="true" className="size-6" strokeWidth={2.5} />
                  </span>
                ) : (
                  <Icon aria-hidden="true" className="size-6" />
                )}
                {t(label)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
