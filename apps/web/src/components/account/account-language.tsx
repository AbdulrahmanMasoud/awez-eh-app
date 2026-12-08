'use client';

import type { ReactNode } from 'react';

import { LanguageSwitch } from '@/components/language-switch';
import { useSaveProfile } from '@/lib/account';
import { useSession } from '@/lib/session';

/**
 * The language choice on the account screen. For a signed-in resident it is also the language
 * of their notifications (`locale` on the account), changed first so the two never disagree.
 */
export function AccountLanguage(): ReactNode {
  const session = useSession();
  const save = useSaveProfile();
  const signedIn = session.data?.signed_in === true;

  return <LanguageSwitch {...(signedIn ? { beforeChange: (locale) => save.mutateAsync({ locale }) } : {})} />;
}
