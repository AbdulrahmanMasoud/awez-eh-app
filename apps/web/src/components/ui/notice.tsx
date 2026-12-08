import type { ReactNode } from 'react';

/** A problem said where it happened, announced to a screen reader. */
export function ErrorNote({ children }: { children: ReactNode }): ReactNode {
  return (
    <p role="alert" className="rounded-md bg-danger-light px-3.5 py-2.5 text-sm text-danger">
      {children}
    </p>
  );
}

/** Something that went well, announced politely. */
export function StatusNote({ children }: { children: ReactNode }): ReactNode {
  return (
    <p role="status" className="rounded-md bg-green-light px-3.5 py-2.5 text-sm text-green-dark">
      {children}
    </p>
  );
}
