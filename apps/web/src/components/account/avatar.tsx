import type { ReactNode } from 'react';
import { Picture } from '@/components/ui/picture';

const sizes = { md: { box: 'size-15 text-2xl', pixels: 60 }, lg: { box: 'size-24 text-2xl', pixels: 96 } } as const;

/**
 * The account's picture, or the first letter of its name as in the demo. The picture comes
 * from the API's media or from Google, already small: it is shown as it is.
 */
export function Avatar({
  name,
  url,
  label,
  size = 'md',
}: {
  name: string;
  url: string | null | undefined;
  /** What a screen reader says for the picture. */
  label: string;
  size?: keyof typeof sizes;
}): ReactNode {
  const { box, pixels } = sizes[size];

  if (url) {
    return (
      <Picture
        src={url}
        alt={label}
        width={pixels}
        height={pixels}
        referrerPolicy="no-referrer"
        className={`${box} shrink-0 rounded-full object-cover`}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`${box} flex shrink-0 items-center justify-center rounded-full bg-green-light font-bold text-green`}
    >
      {Array.from(name.trim())[0] ?? ''}
    </span>
  );
}
