import { isApiError } from '@awez/api';

import { goToSignIn } from './sign-in';

/** The API's own words for a refusal, ours when nothing answered. */
export function problemOf(error: unknown, fallback: string): string {
  return (isApiError(error) && error.message) || fallback;
}

/** A guest is sent to sign in; so is a session the API no longer takes. True when it went. */
export function needsSignIn(signedIn: boolean, error?: unknown): boolean {
  if (!signedIn || (isApiError(error) && error.isUnauthenticated)) {
    goToSignIn();

    return true;
  }

  return false;
}

/** A round icon button of a card or a page: 44 px. */
export const roundButton = 'flex size-11 shrink-0 items-center justify-center rounded-full';
