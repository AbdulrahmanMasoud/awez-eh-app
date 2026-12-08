import type { AppConfig } from '@awez/api';

import type { Choice } from '@/components/publish/fields';

/** An option of the API, named in both languages (`label_ar`/`label_en`, or `name_ar`/`name_en`). */
interface Named {
  readonly value?: string;
  readonly id?: string;
  readonly label_ar?: string;
  readonly label_en?: string;
  readonly name_ar?: string;
  readonly name_en?: string;
}

/** The API's options as chips, in the resident's language. */
export function choicesOf(options: readonly Named[] | null | undefined, locale: string): Choice[] {
  return (options ?? []).flatMap((option) => {
    const value = option.value ?? option.id;
    const label =
      locale === 'en'
        ? (option.label_en ?? option.name_en ?? option.label_ar ?? option.name_ar)
        : (option.label_ar ?? option.name_ar);

    return value === undefined || label === undefined ? [] : [{ value, label }];
  });
}

export type PhotoKind = 'property' | 'used_item' | 'provider_work' | 'place' | 'request';

/**
 * How many photos a kind takes, as the API's configuration says. Without the number the
 * picker sets no cap of its own: the API's `too_many_files` answers instead.
 */
export function photoLimit(config: AppConfig | undefined, kind: PhotoKind): number {
  const photos: Readonly<Record<string, number | undefined>> | undefined = config?.media?.photos;
  const limit = photos?.[kind];

  return typeof limit === 'number' && limit > 0 ? limit : Number.POSITIVE_INFINITY;
}
