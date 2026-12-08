import type { RequestReply, ServiceRequest } from '@awez/api';
import { http, HttpResponse, type HttpHandler } from 'msw';

import { apiError, errors } from './fixtures.ts';
import { closedRequest, feedRequest, matchedRequest, me, myRequest } from './request-fixtures.ts';

type Asked = NonNullable<ServiceRequest> & { new?: boolean; matched_at?: string };

/** What the requests change in the mocked API: the account's own requests and the others it reads. */
export interface RequestWorld {
  mine: Asked[];
  /** Other accounts' requests this account may read; `my_reply` is its own reply. */
  others: Asked[];
  /** The ids of `others` matched to this account (`GET /requests/for-me`). */
  matched: string[];
  /** The lists answer 500. */
  listsFail: boolean;
  /** `POST /requests` answers this limit code. */
  limit: 'too_many_open_requests' | 'too_many_new_requests' | null;
  /** Bodies the API received, newest last. */
  sent: { path: string; body: unknown }[];
  next: number;
}

export function newRequestWorld(): RequestWorld {
  return {
    mine: [structuredClone(myRequest)],
    others: [structuredClone(feedRequest), structuredClone(matchedRequest), structuredClone(closedRequest)],
    matched: [matchedRequest.id],
    listsFail: false,
    limit: null,
    sent: [],
    next: 1,
  };
}

/** A phone number or a link in a text: the API's contact filter refuses it. */
const contact = /(\d[\s-]?){8,}|https?:\/\/|www\./i;

const notFound = () => HttpResponse.json(apiError('not_found', 'لم نجد ما تبحث عنه.'), { status: 404 });
const phoneRequired = () => HttpResponse.json(apiError('phone_required', 'أكّد رقم موبايلك الأول.'), { status: 403 });

function invalid(field: string, message: string) {
  return HttpResponse.json(apiError('validation_failed', 'البيانات المكتوبة فيها مشكلة.', { [field]: [message] }), {
    status: 422,
  });
}

function money(amount: unknown) {
  return typeof amount === 'string' && amount !== ''
    ? { amount: Number(amount).toFixed(2), currency: 'EGP' }
    : undefined;
}

/** The offered price as the API sends it; none when it was left empty. */
function priced(amount: unknown): { offered_price?: { amount: string; currency: string } } {
  const price = money(amount);

  return price === undefined ? {} : { offered_price: price };
}

function page<Row>(rows: readonly Row[]) {
  return { data: rows, links: {}, meta: { next_cursor: null, prev_cursor: null, per_page: 20, search: null } };
}

/** A list row: the request without the replies its page carries. */
function row({ replies: _replies, ...rest }: Asked): Asked {
  return rest;
}

/** The requests endpoints, under the same prefix and sign-in rule as `apiHandlers`. */
export function requestHandlers(
  prefix: string,
  isSignedIn: (request: Request) => boolean,
  needsPhone: () => boolean,
  world: () => RequestWorld,
): HttpHandler[] {
  const path = (rest: string) => `*${prefix}${rest}`;
  const guest = () => HttpResponse.json(errors.unauthenticated, { status: 401 });
  const listed = (request: Request, rows: () => Asked[]) =>
    !isSignedIn(request)
      ? guest()
      : world().listsFail
        ? HttpResponse.json(errors.serverError, { status: 500 })
        : HttpResponse.json(page(rows().map(row)));
  const nextId = (kind: string) => {
    const state = world();

    state.next += 1;

    return `01a21316-9a00-7000-8000-${kind}${String(state.next).padStart(11, '0')}`;
  };
  const find = (id: unknown) => [...world().mine, ...world().others].find((entry) => entry.id === id);

  return [
    http.get(path('/me/requests'), ({ request }) => listed(request, () => world().mine)),
    http.get(path('/me/request-replies'), ({ request }) =>
      listed(request, () => world().others.filter((entry) => entry.my_reply)),
    ),
    http.get(path('/requests/for-me'), ({ request }) =>
      listed(request, () => world().others.filter((entry) => world().matched.includes(entry.id ?? ''))),
    ),
    http.get(path('/requests/open'), ({ request }) => {
      if (!isSignedIn(request)) {
        return guest();
      }

      const query = new URL(request.url).searchParams;
      const q = query.get('q')?.trim() ?? '';
      const area = query.get('area');
      const district = query.get('district_id');

      if (q !== '' && q.length < 3) {
        return HttpResponse.json({
          ...page([]),
          meta: { ...page([]).meta, search: { hint: 'اكتب كلمة من 3 حروف على الأقل.' } },
        });
      }

      const rows = world().others.filter(
        (entry) =>
          (entry.area === 'marketplace' || entry.area === 'other') &&
          entry.status === 'open' &&
          (area === null || entry.area === area) &&
          (district === null || entry.district?.id === district) &&
          (q === '' || (entry.body ?? '').includes(q)),
      );

      return world().listsFail
        ? HttpResponse.json(errors.serverError, { status: 500 })
        : HttpResponse.json(page(rows.map(row)));
    }),
    http.get(path('/requests/:id'), ({ request, params }) => {
      if (!isSignedIn(request)) {
        return guest();
      }

      const found = find(params.id);
      // As the API's policy: someone else's request is readable only while it is open.
      const readable = found !== undefined && (found.mine === true || found.status === 'open');

      return readable ? HttpResponse.json({ data: found }) : notFound();
    }),
    http.post(path('/requests'), async ({ request }) => {
      if (!isSignedIn(request)) {
        return guest();
      }

      if (needsPhone()) {
        return phoneRequired();
      }

      const body = (await request.json()) as Record<string, unknown>;

      world().sent.push({ path: '/requests', body });

      if (world().limit !== null) {
        return HttpResponse.json(apiError(world().limit ?? '', 'عندك أقصى عدد طلبات مفتوحة. اقفل طلب قديم الأول.'), {
          status: 422,
        });
      }

      if (contact.test(String(body.body ?? ''))) {
        return invalid('body', 'متكتبش رقم تليفون أو لينك: التواصل بيكون من خلال الردود.');
      }

      const { budget: _budget, ...base } = structuredClone(myRequest);
      const budget = money(body.budget);
      const made: Asked = {
        ...base,
        id: nextId('c'),
        area: String(body.area),
        body: String(body.body),
        ...(budget ? { budget } : {}),
        replies_count: 0,
        views_count: 0,
        replies: [],
        created_at: '2026-12-08T10:00:00Z',
      };

      world().mine.unshift(made);

      return HttpResponse.json({ data: made }, { status: 201 });
    }),
    http.post(path('/requests/:id/close'), ({ request, params }) => {
      if (!isSignedIn(request)) {
        return guest();
      }

      const found = world().mine.find((entry) => entry.id === params.id);

      if (found === undefined) {
        return notFound();
      }

      found.status = 'closed';
      found.closed_at = '2026-12-08T11:00:00Z';
      found.allowed_actions = [];

      return HttpResponse.json({ data: found });
    }),
    http.post(path('/requests/:id/replies'), async ({ request, params }) => {
      if (!isSignedIn(request)) {
        return guest();
      }

      if (needsPhone()) {
        return phoneRequired();
      }

      const found = world().others.find((entry) => entry.id === params.id);

      if (found === undefined) {
        return notFound();
      }

      if (found.my_reply) {
        return HttpResponse.json(apiError('already_replied', 'رديت على الطلب ده قبل كده.'), { status: 409 });
      }

      if (found.status !== 'open') {
        return HttpResponse.json(apiError('request_not_open', 'الطلب ده اتقفل أو مدته خلصت.'), { status: 409 });
      }

      const body = (await request.json()) as Record<string, unknown>;

      world().sent.push({ path: `/requests/${String(params.id)}/replies`, body });

      if (contact.test(String(body.body ?? ''))) {
        return invalid('body', 'متكتبش رقم تليفون أو لينك في الرد.');
      }

      const reply: RequestReply = {
        id: nextId('b'),
        request_id: found.id ?? '',
        body: String(body.body),
        ...priced(body.offered_price),
        mine: true,
        hidden: false,
        replier: { ...me },
        created_at: '2026-12-08T10:30:00Z',
        updated_at: '2026-12-08T10:30:00Z',
      };

      found.my_reply = reply;

      return HttpResponse.json({ data: reply }, { status: 201 });
    }),
    http.patch(path('/requests/:id/replies/:reply'), async ({ request, params }) => {
      if (!isSignedIn(request)) {
        return guest();
      }

      const found = world().others.find((entry) => entry.id === params.id);
      const reply = found?.my_reply;

      if (found === undefined || reply?.id !== params.reply) {
        return notFound();
      }

      const body = (await request.json()) as Record<string, unknown>;

      world().sent.push({ path: `/requests/${String(params.id)}/replies/${String(params.reply)}`, body });

      if (contact.test(String(body.body ?? ''))) {
        return invalid('body', 'متكتبش رقم تليفون أو لينك في الرد.');
      }

      const kept: RequestReply = { ...reply };

      delete kept.offered_price;
      found.my_reply = {
        ...kept,
        body: String(body.body),
        ...priced(body.offered_price),
        updated_at: '2026-12-08T10:45:00Z',
      };

      return HttpResponse.json({ data: found.my_reply });
    }),
  ];
}
