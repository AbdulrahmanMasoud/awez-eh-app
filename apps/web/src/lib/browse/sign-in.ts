import { withNext } from '@/lib/next-path';

/** To sign-in and back to exactly here: what a guest's tap on a signed-in action does. */
export function goToSignIn(): void {
  window.location.assign(withNext('/sign-in', window.location.pathname + window.location.search));
}
