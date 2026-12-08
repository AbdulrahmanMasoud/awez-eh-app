import { redirect } from 'next/navigation';

import { withNext } from '@/lib/next-path';

import { sessionToken } from './session';

/**
 * For a screen that belongs to an account: without a session cookie the visitor is sent to
 * sign in and brought back. A cookie the API no longer accepts is caught by the screen's first
 * call (`/api/auth/session` drops it).
 */
export async function requireSession(path: string): Promise<void> {
  if ((await sessionToken()) === null) {
    redirect(withNext('/sign-in', path));
  }
}
