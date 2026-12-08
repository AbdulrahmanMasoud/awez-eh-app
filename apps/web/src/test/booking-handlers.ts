import { http, HttpResponse, type HttpHandler } from 'msw';

import {
  type MockBooking,
  craftsman,
  doneVisit,
  incomingVisit,
  myViewing,
  myVisit,
  reviewWithReply,
  reviewWithoutReply,
  searchingUrgent,
  urgentJob,
  urgentOffer,
  urgentStats,
} from './booking-fixtures.ts';
import { apiError, errors } from './fixtures.ts';
import type { PublishWorld } from './publish-handlers.ts';

type Booking = MockBooking & { timeline: unknown[] };
type Urgent = typeof searchingUrgent & { stage: string; offers: unknown[]; allowed_actions: string[] };
type Job = typeof urgentJob & { state: string; eta_minutes: number | null; price: unknown; allowed_actions: string[] };
type MockReview = typeof reviewWithoutReply & { reply: { body: string; at: string } | null };

/** What the bookings change in the mocked API (W6). */
export interface BookingWorld {
  /** The account's own bookings, as the resident. */
  mine: Booking[];
  /** The bookings asked of the account's craftsman profile. */
  incoming: Booking[];
  /** The account's urgent request, while it lasts. */
  urgent: Urgent | null;
  /** How many times the urgent request was read: on the second read an offer has arrived. */
  urgentReads: number;
  /** The urgent jobs asked of the account's craftsman profile. */
  jobs: Job[];
  /** The reviews of the account's craftsman profile. */
  reviews: MockReview[];
  /** The lists answer 500. */
  listsFail: boolean;
  /** Bodies the API received, newest last. */
  sent: { path: string; body: unknown }[];
  next: number;
}

export function newBookingWorld(): BookingWorld {
  return {
    mine: [structuredClone(myVisit), structuredClone(myViewing), structuredClone(doneVisit)] as Booking[],
    incoming: [structuredClone(incomingVisit)] as Booking[],
    urgent: null,
    urgentReads: 0,
    jobs: [structuredClone(urgentJob)] as Job[],
    reviews: [structuredClone(reviewWithoutReply), structuredClone(reviewWithReply)] as MockReview[],
    listsFail: false,
    sent: [],
    next: 1,
  };
}

/** A phone number or a link in a text: the API's contact filter refuses it. */
const contact = /(\d[\s-]?){8,}|https?:\/\/|www\./i;

const notFound = () => HttpResponse.json(apiError('not_found', 'لم نجد ما تبحث عنه.'), { status: 404 });
const phoneRequired = () => HttpResponse.json(apiError('phone_required', 'أكّد رقم موبايلك الأول.'), { status: 403 });
const notAllowed = () =>
  HttpResponse.json(apiError('move_not_allowed', 'الخطوة دي مش متاحة للحجز ده دلوقتي.'), { status: 409 });

function invalid(field: string, message: string) {
  return HttpResponse.json(apiError('validation_failed', 'البيانات المكتوبة فيها مشكلة.', { [field]: [message] }), {
    status: 422,
  });
}

function page<Row>(rows: readonly Row[]) {
  return { data: rows, links: {}, meta: { next_cursor: null, prev_cursor: null, per_page: 20 } };
}

/** A list row: the booking without the timeline its page carries. */
function row({ timeline: _timeline, ...rest }: Booking) {
  return rest;
}

/** What each side may do next, as the API's state machine says (a visit; a viewing is the same for its resident). */
function allowedFor(booking: Booking): string[] {
  if (booking.role === 'resident') {
    return booking.status === 'requested' || booking.status === 'confirmed' ? ['cancel', 'reschedule'] : [];
  }

  const next: Readonly<Record<string, string[]>> = {
    requested: ['confirm', 'decline'],
    confirmed: ['on-the-way', 'cancel', 'reschedule'],
    on_the_way: ['start', 'no-show'],
    in_progress: ['complete'],
  };

  return next[booking.status] ?? [];
}

const moved: Readonly<Record<string, (booking: Booking) => string>> = {
  confirm: () => 'confirmed',
  decline: () => 'declined',
  cancel: (booking) => (booking.role === 'resident' ? 'cancelled_by_resident' : 'cancelled_by_counterpart'),
  'on-the-way': () => 'on_the_way',
  start: () => 'in_progress',
  complete: () => 'completed',
  'no-show': () => 'no_show',
};

function step(booking: Booking, fields: Record<string, unknown>): void {
  booking.timeline.push({
    kind: 'status',
    from_status: null,
    to_status: booking.status,
    by: booking.role,
    note: null,
    old_scheduled_at: null,
    new_scheduled_at: null,
    at: '2026-12-08T10:00:00Z',
    ...fields,
  });
}

/** The bookings, urgent and reviews endpoints, under the same prefix and sign-in rule as `apiHandlers`. */
export function bookingHandlers(
  prefix: string,
  isSignedIn: (request: Request) => boolean,
  needsPhone: () => boolean,
  world: () => BookingWorld,
  publish: () => PublishWorld,
): HttpHandler[] {
  const path = (rest: string) => `*${prefix}${rest}`;
  const guest = () => HttpResponse.json(errors.unauthenticated, { status: 401 });
  const find = (id: unknown) => [...world().mine, ...world().incoming].find((entry) => entry.id === id);
  const nextId = (kind: string) => {
    const state = world();

    state.next += 1;

    return `01a21316-9b00-7000-8000-${kind}${String(state.next).padStart(11, '0')}`;
  };
  const record = (where: string, body: unknown) => world().sent.push({ path: where, body });
  const listed = (request: Request, rows: () => Booking[]) =>
    !isSignedIn(request)
      ? guest()
      : world().listsFail
        ? HttpResponse.json(errors.serverError, { status: 500 })
        : HttpResponse.json(page(rows().map(row)));

  return [
    http.get(path('/me/bookings'), ({ request }) => listed(request, () => world().mine)),
    http.get(path('/me/bookings/incoming'), ({ request }) => listed(request, () => world().incoming)),

    http.get(path('/bookings/:id'), ({ request, params }) => {
      if (!isSignedIn(request)) {
        return guest();
      }

      const booking = find(params.id);

      return booking ? HttpResponse.json({ data: booking }) : notFound();
    }),

    http.post(path('/providers/:id/bookings'), async ({ request, params }) => {
      if (!isSignedIn(request)) {
        return guest();
      }

      if (needsPhone()) {
        return phoneRequired();
      }

      const body = (await request.json()) as Record<string, unknown>;

      record(`/providers/${String(params.id)}/bookings`, body);

      if (typeof body.scheduled_at !== 'string') {
        return invalid('scheduled_at', 'اختار ميعاد الحجز.');
      }

      const booking = {
        ...structuredClone(myVisit),
        id: nextId('b'),
        status: 'requested',
        scheduled_at: body.scheduled_at,
        note: typeof body.note === 'string' ? body.note : null,
        estimated_price: null,
        address: { note: typeof body.address_note === 'string' ? body.address_note : null, location: null },
        allowed_actions: ['cancel', 'reschedule'],
        timeline: [structuredClone(myVisit.timeline[0])],
      } as unknown as Booking;

      world().mine.unshift(booking);

      return HttpResponse.json({ data: booking }, { status: 201 });
    }),

    http.post(path('/bookings/:id/reschedule'), async ({ request, params }) => {
      const booking = find(params.id);

      if (!isSignedIn(request)) {
        return guest();
      }

      if (!booking) {
        return notFound();
      }

      if (!booking.allowed_actions.includes('reschedule')) {
        return notAllowed();
      }

      const body = (await request.json()) as { scheduled_at?: string; reason?: string };

      record(`/bookings/${booking.id}/reschedule`, body);

      if ((body.reason ?? '').trim().length < 3) {
        return invalid('reason', 'اكتب السبب من 3 لـ 500 حرف.');
      }

      const old = booking.scheduled_at;

      booking.scheduled_at = body.scheduled_at ?? old;
      step(booking, {
        kind: 'rescheduled',
        from_status: booking.status,
        note: body.reason,
        old_scheduled_at: old,
        new_scheduled_at: booking.scheduled_at,
      });

      return HttpResponse.json({ data: booking });
    }),

    http.post(path('/bookings/:id/review'), async ({ request, params }) => {
      const booking = find(params.id);

      if (!isSignedIn(request)) {
        return guest();
      }

      if (!booking) {
        return notFound();
      }

      if (!booking.can_review) {
        return HttpResponse.json(apiError('cannot_review', 'الحجز ده مينفعش يتقيّم.'), { status: 409 });
      }

      const body = (await request.json()) as { rating?: number; comment?: string };

      record(`/bookings/${booking.id}/review`, body);

      if (typeof body.comment === 'string' && contact.test(body.comment)) {
        return invalid('comment', 'من غير أرقام تليفونات أو لينكات في التقييم.');
      }

      const id = nextId('d');

      Object.assign(booking, { review: { id, rating: body.rating }, can_review: false });

      return HttpResponse.json(
        { data: { ...reviewWithoutReply, id, rating: body.rating, comment: body.comment ?? null } },
        { status: 201 },
      );
    }),

    http.post(path('/bookings/:id/:move'), async ({ request, params }) => {
      if (!isSignedIn(request)) {
        return guest();
      }

      const move = String(params.move);
      const text = await request.text();
      const body: unknown = text === '' ? {} : JSON.parse(text);
      const urgent = world().urgent;

      record(`/bookings/${String(params.id)}/${move}`, body);

      // An urgent request no craftsman took yet is cancelled the same way.
      if (urgent !== null && urgent.id === params.id) {
        if (move !== 'cancel' || !urgent.allowed_actions.includes('cancel')) {
          return notAllowed();
        }

        Object.assign(urgent, { stage: 'cancelled', status: 'cancelled_by_resident', allowed_actions: [] });

        return HttpResponse.json({ data: urgent });
      }

      const booking = find(params.id);
      const to = moved[move];

      if (!booking) {
        return notFound();
      }

      if (to === undefined || !booking.allowed_actions.includes(move)) {
        return notAllowed();
      }

      const from = booking.status;

      booking.status = to(booking);
      booking.allowed_actions = allowedFor(booking);
      step(booking, { from_status: from, note: (body as { note?: string }).note ?? null });

      return HttpResponse.json({ data: booking });
    }),

    // "A craftsman in 30 minutes", the resident's side.
    http.post(path('/urgent'), async ({ request }) => {
      if (!isSignedIn(request)) {
        return guest();
      }

      if (needsPhone()) {
        return phoneRequired();
      }

      const body = (await request.json()) as Record<string, unknown>;

      record('/urgent', body);

      if (typeof body.trade_id !== 'string' || body.trade_id === '') {
        return invalid('trade_id', 'اختار الصنعة.');
      }

      const state = world();

      state.urgent = { ...structuredClone(searchingUrgent), id: nextId('c') } as Urgent;
      state.urgentReads = 0;

      return HttpResponse.json({ data: state.urgent }, { status: 201 });
    }),

    http.get(path('/urgent/:id'), ({ request, params }) => {
      if (!isSignedIn(request)) {
        return guest();
      }

      const state = world();
      const urgent = state.urgent;

      if (urgent === null || urgent.id !== params.id) {
        return notFound();
      }

      state.urgentReads += 1;

      if (urgent.stage === 'searching' && state.urgentReads >= 2) {
        Object.assign(urgent, { stage: 'choosing', offers: [structuredClone(urgentOffer)] });
      }

      return HttpResponse.json({ data: urgent });
    }),

    http.post(path('/urgent/:id/accept/:provider'), ({ request, params }) => {
      if (!isSignedIn(request)) {
        return guest();
      }

      const state = world();
      const urgent = state.urgent;

      if (urgent === null || urgent.id !== params.id) {
        return notFound();
      }

      if (urgent.stage !== 'choosing') {
        return HttpResponse.json(apiError('offer_gone', 'العرض ده مبقاش متاح.'), { status: 409 });
      }

      Object.assign(urgent, {
        stage: 'accepted',
        status: 'confirmed',
        accepted_provider_id: params.provider,
        allowed_actions: [],
      });

      const booking = {
        ...structuredClone(myVisit),
        id: urgent.id,
        is_urgent: true,
        counterpart: { is_platform: false, ...craftsman },
        note: urgent.note,
        timeline: structuredClone(myVisit.timeline),
      } as unknown as Booking;

      state.mine.unshift(booking);

      return HttpResponse.json({ data: booking });
    }),

    // Craftsman mode.
    http.put(path('/me/provider/availability'), async ({ request }) => {
      if (!isSignedIn(request)) {
        return guest();
      }

      const mine = publish().provider;

      if (mine === null) {
        return notFound();
      }

      const body = (await request.json()) as { available: boolean; lat?: number; lng?: number };

      record('/me/provider/availability', { available: body.available, located: typeof body.lat === 'number' });

      if (body.available && typeof body.lat !== 'number') {
        return invalid('lat', 'محتاجين مكانك.');
      }

      Object.assign(mine, {
        availability: { available: body.available, until: body.available ? '2026-12-08T12:00:00Z' : null },
      });

      return HttpResponse.json({ data: mine });
    }),

    http.get(path('/me/provider/urgent'), ({ request }) => {
      if (!isSignedIn(request)) {
        return guest();
      }

      return publish().provider === null ? notFound() : HttpResponse.json({ data: world().jobs });
    }),

    http.get(path('/me/provider/urgent-stats'), ({ request }) => {
      if (!isSignedIn(request)) {
        return guest();
      }

      return publish().provider === null ? notFound() : HttpResponse.json({ data: urgentStats });
    }),

    http.post(path('/urgent/:id/offer'), async ({ request, params }) => {
      if (!isSignedIn(request)) {
        return guest();
      }

      const job = world().jobs.find((entry) => entry.booking_id === params.id);

      if (!job) {
        return notFound();
      }

      if (!job.allowed_actions.includes('offer')) {
        return notAllowed();
      }

      const body = (await request.json()) as { eta_minutes: number; price?: string };

      record(`/urgent/${job.booking_id}/offer`, body);

      if (body.eta_minutes < 10 || body.eta_minutes > 60) {
        return invalid('eta_minutes', 'الوقت لازم يكون من 10 لـ 60 دقيقة.');
      }

      Object.assign(job, {
        state: 'offered',
        eta_minutes: body.eta_minutes,
        price: body.price ? { amount: Number(body.price).toFixed(2), currency: 'EGP' } : null,
        allowed_actions: [],
      });

      return HttpResponse.json({ data: job });
    }),

    http.post(path('/urgent/:id/decline'), ({ request, params }) => {
      if (!isSignedIn(request)) {
        return guest();
      }

      const job = world().jobs.find((entry) => entry.booking_id === params.id);

      if (!job) {
        return notFound();
      }

      Object.assign(job, { state: 'declined', allowed_actions: [] });

      return HttpResponse.json({ data: job });
    }),

    // A craftsman's reviews: the account's own profile here; anyone else's is the public page's.
    http.get(path('/providers/:id/reviews'), ({ params }) => {
      if (publish().provider?.id !== params.id) {
        return undefined;
      }

      return HttpResponse.json(page(world().reviews));
    }),

    http.post(path('/reviews/:id/reply'), async ({ request, params }) => {
      if (!isSignedIn(request)) {
        return guest();
      }

      const review = world().reviews.find((entry) => entry.id === params.id);

      if (!review) {
        return notFound();
      }

      const body = (await request.json()) as { reply?: string };

      record(`/reviews/${review.id}/reply`, body);

      if (typeof body.reply === 'string' && contact.test(body.reply)) {
        return invalid('reply', 'من غير أرقام تليفونات أو لينكات في الرد.');
      }

      Object.assign(review, { reply: { body: body.reply ?? '', at: '2026-12-08T10:00:00Z' }, can_reply: false });

      return HttpResponse.json({ data: review }, { status: 201 });
    }),
  ];
}
