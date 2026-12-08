import type { Block, Favorite } from '@awez/api';
import { http, HttpResponse, type HttpHandler } from 'msw';

import {
  blockedAccount,
  brokeredProperty,
  contact,
  favoriteOf,
  marketplaceOptions,
  ownerProperty,
  place,
  placePage,
  placesOptions,
  provider,
  realEstateOptions,
  reviews,
  servicesOptions,
  suggestions,
  usedItem,
} from './browse-fixtures.ts';
import { apiError, districts, errors } from './fixtures.ts';

/** What browsing changes in the mocked API: saved items, blocks, reports, viewings. */
export interface BrowseWorld {
  favorites: Set<string>;
  blocks: Block[];
  reported: Set<string>;
  viewings: number;
  /** `PUT /favorites` answers `too_many_favorites`, as the API does at its limit. */
  favoritesFull: boolean;
  /** The lists answer 500: the list screens' error state. */
  listsFail: boolean;
}

export function newBrowseWorld(): BrowseWorld {
  return {
    favorites: new Set(),
    blocks: [blockedAccount],
    reported: new Set(),
    viewings: 0,
    favoritesFull: false,
    listsFail: false,
  };
}

/** A term no row matches: the empty states, with the API's hint. */
export const nothingTerm = 'لاشيء';

const notFound = () => HttpResponse.json(apiError('not_found', 'المطلوب مش موجود.'), { status: 404 });
const phoneRequired = () => HttpResponse.json(apiError('phone_required', 'أكّد رقم موبايلك الأول.'), { status: 403 });
const created = () => new HttpResponse(null, { status: 201 });

function page<Row>(rows: readonly Row[], term: string | null) {
  return {
    data: rows,
    links: {},
    meta: { next_cursor: null, prev_cursor: null, per_page: 20, search: term ? { term, hint: null } : null },
  };
}

/**
 * The browse endpoints, under the same prefix and sign-in rule as `apiHandlers`. `needsPhone`
 * says whether the account has no confirmed number yet: the API then refuses contact, viewings
 * and reports with `phone_required`.
 */
export function browseHandlers(
  prefix: string,
  isSignedIn: (request: Request) => boolean,
  needsPhone: () => boolean,
  world: () => BrowseWorld,
): HttpHandler[] {
  const path = (rest: string) => `*${prefix}${rest}`;
  const guest = () => HttpResponse.json(errors.unauthenticated, { status: 401 });
  const saved = (type: string, id: string | undefined) => world().favorites.has(`${type}:${id ?? ''}`);
  const withFavorite = <Row extends { id?: string; is_favorite?: boolean }>(type: string, row: Row): Row => ({
    ...row,
    is_favorite: saved(type, row.id),
  });
  const list = <Row extends { id?: string; is_favorite?: boolean }>(type: string, rows: readonly Row[]) =>
    http.get(
      path(
        `/${type === 'property' ? 'properties' : type === 'provider' ? 'providers' : type === 'place' ? 'places' : 'used-items'}`,
      ),
      ({ request }) => {
        if (world().listsFail) {
          return HttpResponse.json(errors.serverError, { status: 500 });
        }

        const query = new URL(request.url).searchParams;
        const term = query.get('q');
        const shown =
          term === nothingTerm
            ? []
            : query.get('brokered') === 'true'
              ? rows.filter((row) => (row as { brokered?: boolean }).brokered)
              : rows;

        return HttpResponse.json(
          page(
            shown.map((row) => withFavorite(type, row)),
            term,
          ),
        );
      },
    );
  const one = <Row extends { id?: string; is_favorite?: boolean }>(rest: string, type: string, rows: readonly Row[]) =>
    http.get(path(rest), ({ params }) => {
      const row = rows.find((entry) => entry.id === params.id);

      return row ? HttpResponse.json({ data: withFavorite(type, row) }) : notFound();
    });
  const reveal = (rest: string, rows: readonly { id?: string; brokered?: boolean }[]) =>
    http.post(path(rest), ({ request, params }) => {
      const row = rows.find((entry) => entry.id === params.id);

      if (!isSignedIn(request)) {
        return guest();
      }

      if (row === undefined) {
        return notFound();
      }

      if (row.brokered) {
        return HttpResponse.json(
          apiError('contact_through_platform', 'الإعلان ده بيتعرض عن طريق عاوز إيه. اطلب معاينة.'),
          { status: 409 },
        );
      }

      return needsPhone() ? phoneRequired() : HttpResponse.json({ data: contact });
    });
  const share = (rest: string, title: string | undefined) =>
    http.get(path(rest), ({ params }) =>
      HttpResponse.json({
        data: {
          url: `https://app.awezeh.com/x/${String(params.id)}`,
          title: title ?? '',
          text: title ?? '',
          image_url: null,
        },
      }),
    );
  const properties = [ownerProperty, brokeredProperty];

  return [
    http.get(path('/real-estate/options'), () => HttpResponse.json({ data: { ...realEstateOptions, districts } })),
    http.get(path('/services/options'), () => HttpResponse.json({ data: { ...servicesOptions, districts } })),
    http.get(path('/places/options'), () => HttpResponse.json({ data: { ...placesOptions, districts } })),
    http.get(path('/marketplace/options'), () => HttpResponse.json({ data: { ...marketplaceOptions, districts } })),

    list('property', properties),
    list('provider', [provider]),
    list('place', [place]),
    list('used_item', [usedItem]),
    one('/properties/:id', 'property', properties),
    one('/providers/:id', 'provider', [provider]),
    one('/places/:id', 'place', [placePage]),
    one('/used-items/:id', 'used_item', [usedItem]),
    http.get(path('/providers/:id/reviews'), () =>
      HttpResponse.json({ data: reviews, links: {}, meta: { next_cursor: null } }),
    ),

    reveal('/properties/:id/contact', properties),
    reveal('/providers/:id/contact', [provider]),
    reveal('/used-items/:id/contact', [usedItem]),
    share('/properties/:id/share', ownerProperty.title),
    share('/providers/:id/share', provider.display_name),
    share('/places/:id/share', place.name),
    share('/used-items/:id/share', usedItem.title),

    http.post(path('/properties/:id/viewings'), ({ request }) => {
      if (!isSignedIn(request)) {
        return guest();
      }

      if (needsPhone()) {
        return phoneRequired();
      }

      world().viewings += 1;

      return HttpResponse.json(
        { data: { id: '019ae000-0000-7000-8000-000000000001', status: 'requested' } },
        { status: 201 },
      );
    }),

    http.put(path('/favorites/:type/:id'), ({ request, params }) => {
      if (!isSignedIn(request)) {
        return guest();
      }

      if (world().favoritesFull) {
        return HttpResponse.json(apiError('too_many_favorites', 'وصلت للحد الأقصى من المفضلة.'), { status: 422 });
      }

      world().favorites.add(`${String(params.type)}:${String(params.id)}`);

      return new HttpResponse(null, { status: 204 });
    }),
    http.delete(path('/favorites/:type/:id'), ({ request, params }) => {
      if (!isSignedIn(request)) {
        return guest();
      }

      world().favorites.delete(`${String(params.type)}:${String(params.id)}`);

      return new HttpResponse(null, { status: 204 });
    }),
    http.get(path('/me/favorites'), ({ request }) => {
      if (!isSignedIn(request)) {
        return guest();
      }

      const rows: Favorite[] = properties.filter((row) => saved('property', row.id)).map((row) => favoriteOf(row));

      return HttpResponse.json({ data: rows, links: {}, meta: { next_cursor: null } });
    }),

    http.post(path('/reports'), async ({ request }) => {
      if (!isSignedIn(request)) {
        return guest();
      }

      if (needsPhone()) {
        return phoneRequired();
      }

      const { type, id } = (await request.json()) as { type: string; id: string };
      const key = `${type}:${id}`;

      if (world().reported.has(key)) {
        return HttpResponse.json(apiError('already_reported', 'بلّغت عن ده قبل كده.'), { status: 409 });
      }

      world().reported.add(key);

      return created();
    }),

    http.get(path('/me/blocks'), ({ request }) =>
      isSignedIn(request)
        ? HttpResponse.json({ data: world().blocks, links: {}, meta: { next_cursor: null } })
        : guest(),
    ),
    http.post(path('/blocks/:id'), ({ request, params }) => {
      if (!isSignedIn(request)) {
        return guest();
      }

      world().blocks = [
        ...world().blocks,
        { user_id: String(params.id), name: 'حساب محظور', blocked_at: '2026-12-08T10:00:00Z' },
      ];

      return created();
    }),
    http.delete(path('/blocks/:id'), ({ request, params }) => {
      if (!isSignedIn(request)) {
        return guest();
      }

      world().blocks = world().blocks.filter((block) => block.user_id !== params.id);

      return new HttpResponse(null, { status: 204 });
    }),

    http.get(path('/search/suggest'), () => HttpResponse.json({ data: suggestions })),
    http.get(path('/search'), ({ request }) => {
      const term = new URL(request.url).searchParams.get('q') ?? '';
      const empty = { total: 0, items: [] };

      if (term === nothingTerm) {
        return HttpResponse.json({
          data: {
            term,
            hint: null,
            trades: empty,
            place_categories: empty,
            districts: empty,
            properties: empty,
            providers: empty,
            places: empty,
            used_items: empty,
          },
        });
      }

      return HttpResponse.json({
        data: {
          term,
          hint: null,
          trades: { total: 1, items: [servicesOptions.trades[0]] },
          place_categories: empty,
          districts: empty,
          properties: { total: 2, items: properties.map((row) => withFavorite('property', row)) },
          providers: { total: 1, items: [withFavorite('provider', provider)] },
          places: { total: 1, items: [withFavorite('place', place)] },
          used_items: { total: 1, items: [withFavorite('used_item', usedItem)] },
        },
      });
    }),
  ];
}
