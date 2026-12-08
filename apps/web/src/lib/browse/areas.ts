import type { FavoriteType } from '@awez/api';
import type { MessageKey } from '@awez/i18n';

/** The four areas a resident browses: where each lives on the site and at the API. */
export const areas = {
  'real-estate': {
    path: '/real-estate',
    titleKey: 'realEstate.title',
    descriptionKey: 'realEstate.emptyDescription',
    favorite: 'property',
    icon: 'building',
    tone: 'bg-blue-light text-blue',
  },
  services: {
    path: '/services',
    titleKey: 'services.title',
    descriptionKey: 'services.emptyDescription',
    favorite: 'provider',
    icon: 'wrench',
    tone: 'bg-orange-light text-orange',
  },
  places: {
    path: '/places',
    titleKey: 'places.title',
    descriptionKey: 'places.emptyDescription',
    favorite: 'place',
    icon: 'store',
    tone: 'bg-green-light text-green',
  },
  used: {
    path: '/used',
    titleKey: 'used.title',
    descriptionKey: 'used.emptyDescription',
    favorite: 'used_item',
    icon: 'recycle',
    tone: 'bg-purple-light text-purple',
  },
} as const satisfies Record<
  string,
  { path: string; titleKey: MessageKey; descriptionKey: MessageKey; favorite: FavoriteType; icon: string; tone: string }
>;

export type Area = keyof typeof areas;

export const areaNames = Object.keys(areas) as Area[];

export function isArea(value: string): value is Area {
  return value in areas;
}

/** The area a favorite, a report or a share belongs to. */
export function areaOfType(type: string): Area | null {
  return areaNames.find((area) => areas[area].favorite === type) ?? null;
}

export function itemHref(area: Area, id: string): string {
  return `${areas[area].path}/${id}`;
}
