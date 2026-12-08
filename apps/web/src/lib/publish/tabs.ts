/** The tabs of "My listings": the three kinds of listings, and the claims of places. */
export type ListTab = 'properties' | 'used-items' | 'places' | 'place-claims';

export const listTabs: readonly ListTab[] = ['properties', 'used-items', 'places', 'place-claims'];

/** The tab an address asks for (`?kind=`); the properties when it names none this app knows. */
export function tabOf(value: string | string[] | undefined): ListTab {
  return listTabs.find((tab) => tab === value) ?? 'properties';
}
