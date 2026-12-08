import { Circle, type LucideIcon, icons } from 'lucide-react';
import type { ReactNode } from 'react';

/**
 * The API names trades and categories by Lucide's names (`snowflake`, `utensils`). This draws
 * one by its name, on the server only: the whole icon set must never reach a browser.
 */
export function NamedIcon({ name, className }: { name: string | null | undefined; className?: string }): ReactNode {
  const pascal = (name ?? '')
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
  const Icon: LucideIcon = (icons as Record<string, LucideIcon | undefined>)[pascal] ?? Circle;

  return <Icon aria-hidden="true" className={className} />;
}
