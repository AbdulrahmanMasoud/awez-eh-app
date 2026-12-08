import type { ImageProps } from 'next/image';
// The same `getImageProps` that `next/image` exports, from its own file: `next/image` also
// exports the `Image` client component, and importing it would ship that component's script.
import { getImageProps } from 'next/dist/shared/lib/image-external-get-image-props';
import type { ReactNode } from 'react';
import { preload } from 'react-dom';

type PictureProps = Omit<ImageProps, 'src' | 'unoptimized' | 'priority' | 'preload' | 'loader' | 'fill'> & {
  src: string;
  /** The page's largest picture: fetched first and early (LCP). */
  priority?: boolean;
};

/**
 * A picture the API already sized (`thumb_url` 480, `large_url` 1600, avatars): `next/image`'s
 * own attributes (size, lazy loading, decoding) through `getImageProps`, as a plain `<img>`.
 * The `Image` component would add about 5 KB of client script to each public page for nothing
 * it does with an image served as it is (DECISIONS.md).
 */
export function Picture({ priority = false, alt, ...rest }: PictureProps): ReactNode {
  const { props } = getImageProps({
    ...rest,
    alt,
    unoptimized: true,
    ...(priority ? { loading: 'eager' as const, fetchPriority: 'high' as const } : {}),
  });

  if (priority) {
    preload(props.src, { as: 'image', fetchPriority: 'high' });
  }

  // eslint-disable-next-line @next/next/no-img-element -- the attributes come from next/image's getImageProps
  return <img {...props} alt={alt} />;
}
