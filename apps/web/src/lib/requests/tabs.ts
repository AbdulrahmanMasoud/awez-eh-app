import type { OpenRequestFilters, RequestListKind } from '@awez/api/react';

/** The tabs of `/requests`, in the order shown: the open feed first, as in the demo. */
export const requestTabs: readonly RequestListKind[] = ['open', 'for-me', 'mine', 'replied'];

type Param = string | string[] | undefined;

function one(value: Param): string | undefined {
  const first = Array.isArray(value) ? value[0] : value;

  return first === undefined || first.trim() === '' ? undefined : first.trim();
}

/** The tab an address asks for (`?tab=`); the open feed when it names none this app knows. */
export function requestTabOf(value: Param): RequestListKind {
  return requestTabs.find((tab) => tab === one(value)) ?? 'open';
}

/** The open feed's filters as the address holds them; an area the feed does not take is dropped. */
export function openFiltersOf(params: { area?: Param; district?: Param; q?: Param }): OpenRequestFilters {
  const area = one(params.area);

  return {
    area: area === 'marketplace' || area === 'other' ? area : undefined,
    district_id: one(params.district),
    q: one(params.q)?.slice(0, 100),
  };
}

/** The address of a tab, with the feed's filters when it is the feed. */
export function requestsPath(tab: RequestListKind, filters: OpenRequestFilters = {}): string {
  const query = new URLSearchParams({ tab });

  if (tab === 'open') {
    for (const [name, value] of [
      ['area', filters.area],
      ['district', filters.district_id],
      ['q', filters.q],
    ] as const) {
      if (typeof value === 'string' && value !== '') {
        query.set(name, value);
      }
    }
  }

  return `/requests?${query.toString()}`;
}
