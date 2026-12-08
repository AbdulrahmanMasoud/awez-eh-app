import type { ReactNode } from 'react';

/** A grey block in the shape of what is coming: a screen is never a blank spinner. */
export function Skeleton({ className = '' }: { className?: string }): ReactNode {
  return <span aria-hidden="true" className={`block animate-pulse rounded-md bg-line ${className}`} />;
}
