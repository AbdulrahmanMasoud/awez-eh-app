/**
 * Where to go after signing in. Only a path of this site is accepted: `next` comes from the
 * address bar, and an outside address there would make the sign-in page a redirector.
 */
export function safeNext(value: string | readonly string[] | null | undefined): string | null {
  if (typeof value !== 'string' || !/^\/(?![/\\])/.test(value) || value.length > 500) {
    return null;
  }

  // Backslashes and control characters have no place in a path we wrote ourselves.
  const odd = Array.from(value).some((character) => character === '\\' || character.charCodeAt(0) < 0x20);

  if (odd || value.startsWith('/api/')) {
    return null;
  }

  return value;
}

/** A path with `next` carried along. */
export function withNext(path: string, next: string | null): string {
  return next === null ? path : `${path}?next=${encodeURIComponent(next)}`;
}

interface SignedIn {
  readonly created?: boolean;
  readonly needs_phone: boolean;
}

/**
 * The step after signing in: a new account sees the onboarding, an account without a phone is
 * offered the confirmation, anyone else goes back to where they were.
 */
export function afterSignIn(session: SignedIn, next: string | null): string {
  if (session.created === true) {
    return withNext('/welcome', next);
  }

  return session.needs_phone ? withNext('/me/phone', next) : (next ?? '/me');
}
