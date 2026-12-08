import type { MyPlace, MyProperty, MyProvider, MyUsedItem, PlaceClaim, PlaceItem, PlaceOffer } from '@awez/api';
import { http, HttpResponse, type HttpHandler } from 'msw';

import { placePage } from './browse-fixtures.ts';
import { apiError, errors } from './fixtures.ts';
import { claimablePlace, myProperty, newProvider, rejectedUsedItem, uploadOf } from './publish-fixtures.ts';

type Owned = MyProperty | MyUsedItem | MyPlace;

/** What publishing changes in the mocked API: the owner's listings, claims, profile and uploads. */
export interface PublishWorld {
  properties: MyProperty[];
  usedItems: MyUsedItem[];
  places: MyPlace[];
  claims: PlaceClaim[];
  provider: MyProvider | null;
  items: Record<string, PlaceItem[]>;
  offers: Record<string, PlaceOffer[]>;
  /** `POST /uploads` refuses the file, as the API does with a type it does not take. */
  uploadsFail: boolean;
  /** The owner's lists answer 500. */
  listsFail: boolean;
  /** Bodies the API received, newest last, for tests to read. */
  sent: { path: string; body: unknown }[];
  next: number;
}

export function newPublishWorld(): PublishWorld {
  return {
    properties: [{ ...myProperty }],
    usedItems: [{ ...rejectedUsedItem }],
    places: [],
    claims: [],
    provider: null,
    items: {},
    offers: {},
    uploadsFail: false,
    listsFail: false,
    sent: [],
    next: 1,
  };
}

/** A title the mocked API refuses field by field: the forms' API-error state. */
export const refusedTitle = 'عنوان مرفوض';

const notFound = () => HttpResponse.json(apiError('not_found', 'المطلوب مش موجود.'), { status: 404 });
const phoneRequired = () => HttpResponse.json(apiError('phone_required', 'أكّد رقم موبايلك الأول.'), { status: 403 });
const notAllowed = () =>
  HttpResponse.json(apiError('action_not_allowed', 'الخطوة دي مش متاحة للإعلان دلوقتي.'), { status: 409 });

function page<Row>(rows: readonly Row[]) {
  return { data: rows, links: {}, meta: { next_cursor: null, prev_cursor: null, per_page: 20 } };
}

/** Where a move leaves a listing, and what may come next (the API's state machine, simplified). */
const moves: Readonly<Record<string, { status: string; allowed: (rent: boolean) => string[]; editable: boolean }>> = {
  submit: { status: 'pending_review', allowed: () => ['archive'], editable: true },
  pause: { status: 'paused', allowed: () => ['resume', 'archive'], editable: true },
  resume: {
    status: 'published',
    allowed: (rent) => ['pause', rent ? 'mark_rented' : 'mark_sold', 'archive'],
    editable: true,
  },
  sold: { status: 'sold', allowed: () => [], editable: false },
  rented: { status: 'rented', allowed: () => [], editable: false },
  archive: { status: 'archived', allowed: () => [], editable: false },
};

const actionOf = (path: string) => (path === 'sold' ? 'mark_sold' : path === 'rented' ? 'mark_rented' : path);

/**
 * The parts of a multipart body, read as text: Node's own form parser refuses the File of
 * jsdom that a component test sends. Each part's name, and the value of the ones that are text.
 */
async function partsOf(request: Request): Promise<{ name: string; value: string | null }[]> {
  const text = await request.text();

  return [...text.matchAll(/name="([^"]+)"(; filename="[^"]*")?\r\n(?:[^\r\n]+\r\n)*\r\n([^]*?)\r\n--/g)].map(
    (match) => ({
      name: match[1] ?? '',
      value: match[2] === undefined ? (match[3] ?? '') : null,
    }),
  );
}

function money(amount: unknown) {
  return typeof amount === 'string' && amount !== '' ? { amount: Number(amount).toFixed(2), currency: 'EGP' } : null;
}

/**
 * The publishing endpoints, under the same prefix and sign-in rule as `apiHandlers`, placed
 * before the browse handlers: a single GET this world does not know falls through to them.
 */
export function publishHandlers(
  prefix: string,
  isSignedIn: (request: Request) => boolean,
  needsPhone: () => boolean,
  world: () => PublishWorld,
): HttpHandler[] {
  const path = (rest: string) => `*${prefix}${rest}`;
  const guest = () => HttpResponse.json(errors.unauthenticated, { status: 401 });
  /** The answer to a write the account may not make, or null when it may. */
  const refusal = (request: Request) => (!isSignedIn(request) ? guest() : needsPhone() ? phoneRequired() : null);
  const id = (prefixOf: string) => {
    const state = world();

    state.next += 1;

    return `${prefixOf}-${String(state.next).padStart(4, '0')}`;
  };
  const record = (rest: string, body: unknown) => world().sent.push({ path: rest, body });
  const refusedFields = (body: Record<string, unknown>) =>
    body.title === refusedTitle || body.name === refusedTitle
      ? HttpResponse.json(
          apiError('validation_failed', 'البيانات المكتوبة فيها مشكلة.', {
            [body.title === refusedTitle ? 'title' : 'name']: ['الكلام ده مش مسموح في العنوان.'],
          }),
          { status: 422 },
        )
      : null;

  /** The owner's list, its single page for editing, and its moves, for one kind. */
  const kind = <Row extends Owned>(
    rest: string,
    rows: () => Row[],
    make: (body: Record<string, unknown>, rowId: string) => Row,
  ): HttpHandler[] => [
    http.get(path(`/me${rest}`), ({ request }) =>
      !isSignedIn(request)
        ? guest()
        : world().listsFail
          ? HttpResponse.json(errors.serverError, { status: 500 })
          : HttpResponse.json(page(rows())),
    ),
    http.get(path(`${rest}/:id`), ({ params }) => {
      const row = rows().find((entry) => entry.id === params.id);

      return row === undefined ? undefined : HttpResponse.json({ data: row });
    }),
    http.post(path(rest), async ({ request }) => {
      const refused = refusal(request);

      if (refused) {
        return refused;
      }

      const body = (await request.json()) as Record<string, unknown>;

      record(rest, body);

      const bad = refusedFields(body);

      if (bad) {
        return bad;
      }

      const row = make(body, id(rest.slice(1)));

      rows().unshift(row);

      return HttpResponse.json({ data: row }, { status: 201 });
    }),
    http.patch(path(`${rest}/:id`), async ({ request, params }) => {
      const refused = refusal(request);

      if (refused) {
        return refused;
      }

      const row = rows().find((entry) => entry.id === params.id);

      if (row === undefined) {
        return notFound();
      }

      if (!row.editable) {
        return HttpResponse.json(apiError('listing_not_editable', 'الإعلان ده مينفعش يتعدل.'), { status: 409 });
      }

      const body = (await request.json()) as Record<string, unknown>;

      record(`${rest}/${String(params.id)}`, body);

      const bad = refusedFields(body);

      if (bad) {
        return bad;
      }

      Object.assign(row, 'title' in body ? { title: body.title } : {}, 'name' in body ? { name: body.name } : {});
      Object.assign(row, 'description' in body ? { description: body.description } : {});

      return HttpResponse.json({ data: row });
    }),
    // Other posts under a listing (contact, viewings, claim, items) fall through to their own handlers.
    http.post(path(`${rest}/:id/:move`), ({ request, params }) => {
      const row = rows().find((entry) => entry.id === params.id);
      const move = moves[String(params.move)];

      if (row === undefined || move === undefined) {
        return undefined;
      }

      const refused = refusal(request);

      if (refused) {
        return refused;
      }

      if (!(row.allowed_actions ?? []).includes(actionOf(String(params.move)))) {
        return notAllowed();
      }

      const rent = 'purpose' in row && row.purpose === 'rent';

      Object.assign(row, { status: move.status, allowed_actions: move.allowed(rent), editable: move.editable });

      return HttpResponse.json({ data: row });
    }),
  ];

  const owned = (body: Record<string, unknown>, rowId: string) => ({
    id: rowId,
    status: body.submit === false ? 'draft' : 'pending_review',
    rejection_reason: null,
    changed_since_review: false,
    editable: true,
    allowed_actions: body.submit === false ? ['submit', 'archive'] : ['archive'],
    published_at: null,
    created_at: '2026-12-08T09:00:00Z',
    photos: (Array.isArray(body.photos) ? (body.photos as string[]) : []).map(uploadOf),
  });

  const ownPlace = (placeId: string) => world().places.find((row) => row.id === placeId);

  return [
    // Uploads ahead of the form.
    http.post(path('/uploads'), ({ request }) => {
      const refused = refusal(request);

      if (refused) {
        return refused;
      }

      return world().uploadsFail
        ? HttpResponse.json(
            apiError('validation_failed', 'الملف ده مش صورة نقدر نستقبلها.', {
              file: ['الصورة لازم تكون JPEG أو PNG أو WebP.'],
            }),
            { status: 422 },
          )
        : HttpResponse.json({ data: uploadOf(id('upload')) }, { status: 201 });
    }),
    http.get(path('/uploads/:id'), ({ params }) => HttpResponse.json({ data: uploadOf(String(params.id)) })),
    http.delete(path('/uploads/:id'), () => new HttpResponse(null, { status: 204 })),

    ...kind(
      '/properties',
      () => world().properties,
      (body, rowId) => ({
        ...owned(body, rowId),
        purpose: String(body.purpose ?? 'sale'),
        type: String(body.type ?? ''),
        title: String(body.title ?? ''),
        description: String(body.description ?? ''),
        price: money(body.price) ?? { amount: '0.00', currency: 'EGP' },
        brokered: false,
        views_count: 0,
      }),
    ),
    ...kind(
      '/used-items',
      () => world().usedItems,
      (body, rowId) => ({
        ...owned(body, rowId),
        published_at: '',
        category: String(body.category ?? ''),
        title: String(body.title ?? ''),
        description: String(body.description ?? ''),
        price: money(body.price) ?? { amount: '0.00', currency: 'EGP' },
        condition: String(body.condition ?? ''),
        views_count: 0,
      }),
    ),
    // The owner's place opens with what the public page of a place carries.
    http.get(path('/places/:id'), ({ params }) => {
      if (params.id === claimablePlace.id) {
        return HttpResponse.json({ data: claimablePlace });
      }

      const row = ownPlace(String(params.id));

      return row === undefined
        ? undefined
        : HttpResponse.json({ data: { ...placePage, ...row, hours: [], items: [], offers: [], claimable: false } });
    }),
    ...kind(
      '/places',
      () => world().places,
      (body, rowId) => ({
        ...owned(body, rowId),
        name: String(body.name ?? ''),
        description: String(body.description ?? ''),
        phone: String(body.phone ?? ''),
        delivers: body.delivers === true,
        has_offers: false,
        claimable: false,
      }),
    ),

    http.get(path('/me/place-claims'), ({ request }) =>
      isSignedIn(request) ? HttpResponse.json(page(world().claims)) : guest(),
    ),
    http.post(path('/places/:id/claim'), async ({ request, params }) => {
      const refused = refusal(request);

      if (refused) {
        return refused;
      }

      if (params.id !== claimablePlace.id) {
        return HttpResponse.json(apiError('place_already_owned', 'المكان ده ليه صاحب على التطبيق.'), { status: 409 });
      }

      if (world().claims.some((entry) => entry.place?.id === params.id && entry.status === 'pending')) {
        return HttpResponse.json(apiError('claim_exists', 'عندك طلب على المكان ده بيتراجع.'), { status: 409 });
      }

      const parts = await partsOf(request);
      const entry: PlaceClaim = {
        id: id('claim'),
        place: { id: claimablePlace.id, name: claimablePlace.name },
        note: parts.find((part) => part.name === 'note')?.value ?? '',
        status: 'pending',
        rejection_reason: null,
        created_at: '2026-12-08T09:00:00Z',
        decided_at: null,
      };

      record(`/places/${claimablePlace.id}/claim`, {
        note: entry.note,
        proof: parts.filter((part) => part.name === 'proof[]').length,
      });
      world().claims.unshift(entry);

      return HttpResponse.json({ data: entry }, { status: 201 });
    }),

    http.put(path('/places/:id/hours'), async ({ request, params }) => {
      const refused = refusal(request);

      if (refused) {
        return refused;
      }

      const body = (await request.json()) as { hours?: unknown[] };

      record(`/places/${String(params.id)}/hours`, body);

      return HttpResponse.json({ data: body.hours ?? [] });
    }),
    http.get(path('/places/:id/items'), ({ params }) =>
      HttpResponse.json({ data: world().items[String(params.id)] ?? [] }),
    ),
    http.post(path('/places/:id/items'), async ({ request, params }) => {
      const refused = refusal(request);

      if (refused) {
        return refused;
      }

      const body = (await request.json()) as Record<string, unknown>;
      const price = money(body.price);
      const item: PlaceItem = {
        id: id('item'),
        name: String(body.name ?? ''),
        ...(typeof body.section === 'string' ? { section: body.section } : {}),
        ...(typeof body.description === 'string' ? { description: body.description } : {}),
        ...(price === null ? {} : { price }),
        is_available: body.is_available !== false,
      };
      const placeId = String(params.id);

      record(`/places/${placeId}/items`, body);
      world().items[placeId] = [...(world().items[placeId] ?? []), item];

      return HttpResponse.json({ data: item }, { status: 201 });
    }),
    http.patch(path('/places/:id/items/:item'), async ({ request, params }) => {
      const item = (world().items[String(params.id)] ?? []).find((entry) => entry.id === params.item);

      if (item === undefined) {
        return notFound();
      }

      Object.assign(item, (await request.json()) as Partial<PlaceItem>);

      return HttpResponse.json({ data: item });
    }),
    http.delete(path('/places/:id/items/:item'), ({ params }) => {
      const placeId = String(params.id);

      world().items[placeId] = (world().items[placeId] ?? []).filter((entry) => entry.id !== params.item);

      return new HttpResponse(null, { status: 204 });
    }),
    http.get(path('/places/:id/offers'), ({ params }) =>
      HttpResponse.json({ data: world().offers[String(params.id)] ?? [] }),
    ),
    http.post(path('/places/:id/offers'), async ({ request, params }) => {
      const body = (await request.json()) as Record<string, unknown>;
      const offer: PlaceOffer = {
        id: id('offer'),
        title: String(body.title ?? ''),
        description: typeof body.description === 'string' ? body.description : null,
        starts_at: String(body.starts_at ?? ''),
        ends_at: String(body.ends_at ?? ''),
      };
      const placeId = String(params.id);

      record(`/places/${placeId}/offers`, body);
      world().offers[placeId] = [...(world().offers[placeId] ?? []), offer];

      return HttpResponse.json({ data: offer }, { status: 201 });
    }),
    http.delete(path('/places/:id/offers/:offer'), ({ params }) => {
      const placeId = String(params.id);

      world().offers[placeId] = (world().offers[placeId] ?? []).filter((entry) => entry.id !== params.offer);

      return new HttpResponse(null, { status: 204 });
    }),

    // The craftsman profile: one per account.
    http.get(path('/me/provider'), ({ request }) => {
      if (!isSignedIn(request)) {
        return guest();
      }

      const mine = world().provider;

      return mine === null ? notFound() : HttpResponse.json({ data: mine });
    }),
    http.post(path('/me/provider'), async ({ request }) => {
      const refused = refusal(request);

      if (refused) {
        return refused;
      }

      if (world().provider !== null) {
        return HttpResponse.json(apiError('provider_exists', 'عندك بروفايل صنايعي بالفعل.'), { status: 409 });
      }

      const body = (await request.json()) as Record<string, unknown>;

      record('/me/provider', body);
      world().provider = {
        ...newProvider,
        display_name: String(body.display_name ?? ''),
        bio: String(body.bio ?? ''),
      };

      return HttpResponse.json({ data: world().provider }, { status: 201 });
    }),
    http.patch(path('/me/provider'), async ({ request }) => {
      const mine = world().provider;

      if (mine === null) {
        return notFound();
      }

      const body = (await request.json()) as Record<string, unknown>;

      record('/me/provider', body);
      Object.assign(mine, 'display_name' in body ? { display_name: body.display_name } : {});

      return HttpResponse.json({ data: mine });
    }),
    http.post(path('/me/provider/verification'), async ({ request }) => {
      const mine = world().provider;
      const parts = await partsOf(request);

      if (mine === null) {
        return notFound();
      }

      record('/me/provider/verification', { sides: parts.map((part) => part.name) });
      mine.verification = {
        status: 'pending',
        rejection_reason: null,
        requested_at: '2026-12-08T09:00:00Z',
        decided_at: null,
      };

      return HttpResponse.json({ data: mine.verification }, { status: 201 });
    }),
    http.post(path('/me/provider/:move'), ({ params }) => {
      const mine = world().provider;
      const move = moves[String(params.move)];

      if (mine === null || move === undefined) {
        return notFound();
      }

      if (!(mine.allowed_actions ?? []).includes(String(params.move))) {
        return notAllowed();
      }

      Object.assign(mine, { status: move.status, allowed_actions: move.allowed(false), editable: move.editable });

      return HttpResponse.json({ data: mine });
    }),
  ];
}
