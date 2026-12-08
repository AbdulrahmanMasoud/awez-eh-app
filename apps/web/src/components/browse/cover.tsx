import type { Photo } from '@awez/api';
import Image from 'next/image';
import type { ReactNode } from 'react';

import { NamedIcon } from './named-icon';

/**
 * An item's photo in a card or at the top of its page, or its area's icon when it has none
 * (or the API is still preparing it). The API already made the sizes (`thumb_url` 480,
 * `large_url` 1600), so the image is served as it is.
 */
export function Cover({
  photo,
  alt,
  icon,
  tone = 'bg-green-light text-green',
  size = 'thumb',
  priority = false,
  className = '',
}: {
  photo: Photo | null | undefined;
  alt: string;
  icon: string;
  tone?: string;
  size?: 'thumb' | 'large';
  priority?: boolean;
  className?: string;
}): ReactNode {
  const source = size === 'large' ? photo?.large_url : photo?.thumb_url;

  if (!photo || photo.processing || !source) {
    return (
      <span className={`flex items-center justify-center ${tone} ${className}`}>
        <NamedIcon name={icon} className="size-9 opacity-70" />
      </span>
    );
  }

  return (
    <Image
      src={source}
      alt={alt}
      width={photo.width ?? 480}
      height={photo.height ?? 360}
      unoptimized
      priority={priority}
      className={`object-cover ${className}`}
    />
  );
}
