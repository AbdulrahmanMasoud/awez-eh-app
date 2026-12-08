import type { Account, NotificationPreferences } from '@awez/api';
import { http, HttpResponse, type HttpHandler } from 'msw';

import { type BookingWorld, bookingHandlers, newBookingWorld } from './booking-handlers.ts';
import { type BrowseWorld, browseHandlers, newBrowseWorld } from './browse-handlers.ts';
import { account, apiError, appConfig, errors, notificationPreferences, phone, pixel } from './fixtures.ts';
import {
  type NotificationWorld,
  newNotificationWorld,
  notificationHandlers,
  unreadOf,
} from './notification-handlers.ts';
import { type PublishWorld, newPublishWorld, publishHandlers } from './publish-handlers.ts';
import { type RequestWorld, newRequestWorld, requestHandlers } from './request-handlers.ts';

/** The token the mocked API knows. Anything else is a guest. */
export const knownToken = 'e2e-known-token';

/**
 * What the mocked API remembers between calls, so a flow can be followed through: the account
 * as the screens changed it, the open phone confirmation, the notification switches.
 */
export interface World {
  account: Account;
  preferences: NotificationPreferences;
  /** How `POST /me/phone` answers: the way `GET /app/config` announces. */
  phoneMethod: 'code' | 'whatsapp';
  /** The number waiting to be confirmed. */
  pendingPhone: string | null;
  attemptsLeft: number;
  /** How long a confirmation stays open. */
  confirmationSeconds: number;
  /** After `DELETE /me` the token is no longer known. */
  deleted: boolean;
  /** Favorites, blocks, reports and viewings (W3). */
  browse: BrowseWorld;
  /** The owner's listings, claims, profile and uploads (W4). */
  publish: PublishWorld;
  /** The account's requests and the others it reads (W5). */
  requests: RequestWorld;
  /** Bookings, the urgent request, craftsman mode and reviews (W6). */
  bookings: BookingWorld;
  /** The account's notifications and this device's push token (W7). */
  notifications: NotificationWorld;
}

export function newWorld(): World {
  return {
    account: { ...account },
    preferences: { push: { ...notificationPreferences.push } },
    phoneMethod: 'code',
    pendingPhone: null,
    attemptsLeft: 5,
    confirmationSeconds: 600,
    deleted: false,
    browse: newBrowseWorld(),
    publish: newPublishWorld(),
    requests: newRequestWorld(),
    bookings: newBookingWorld(),
    notifications: newNotificationWorld(),
  };
}

/** The WhatsApp message arrived: the API confirms the number that sent it. */
export function confirmPhone(world: World): void {
  world.account = {
    ...world.account,
    phone: phone.confirmed,
    phone_verified_at: '2026-12-08T10:00:00Z',
    needs_phone: false,
  };
  world.pendingPhone = null;
}

export function hasKnownToken(request: Request): boolean {
  return request.headers.get('authorization') === `Bearer ${knownToken}`;
}

/**
 * The mocked API under a prefix: `/api/v1` for the stand-in server the end-to-end suite runs
 * the app against, `/api/proxy/v1` for component tests, which see what the browser sees.
 */
export function apiHandlers(
  prefix: string,
  isSignedIn: (request: Request) => boolean,
  world: () => World,
): HttpHandler[] {
  const path = (rest: string) => `*${prefix}${rest}`;
  const guest = () => HttpResponse.json(errors.unauthenticated, { status: 401 });
  const signedIn = (request: Request) => isSignedIn(request) && !world().deleted;
  // The account as the API answers it: with how many of its notifications are unread.
  const me = () =>
    HttpResponse.json({
      data: { ...world().account, unread_notifications: unreadOf(world().notifications) },
    });

  return [
    http.get(path('/app/config'), () =>
      HttpResponse.json({ data: { ...appConfig, phone_confirmation: world().phoneMethod } }),
    ),

    http.post(path('/auth/google'), async ({ request }) => {
      const { id_token: idToken } = (await request.json()) as { id_token: string };

      if (idToken.includes('invalid')) {
        return HttpResponse.json(errors.invalidToken, { status: 401 });
      }

      const state = world();

      state.deleted = false;

      // An ID token that says "new" stands for a first sign-in: the API answers 201.
      return HttpResponse.json(
        { data: { token: knownToken, user: state.account, needs_phone: state.account.needs_phone } },
        { status: idToken.includes('new') ? 201 : 200 },
      );
    }),
    http.post(path('/auth/sign-out'), () => new HttpResponse(null, { status: 204 })),

    http.get(path('/me'), ({ request }) => (signedIn(request) ? me() : guest())),
    http.patch(path('/me'), async ({ request }) => {
      if (!signedIn(request)) {
        return guest();
      }

      const change = (await request.json()) as Partial<Account>;

      if (change.name !== undefined && change.name.trim() === 'ممنوع') {
        return HttpResponse.json(
          apiError('validation_failed', 'بعض البيانات المرسلة غير صحيحة.', { name: ['الاسم ده مش مسموح.'] }),
          {
            status: 422,
          },
        );
      }

      world().account = { ...world().account, ...change };

      return me();
    }),
    http.delete(path('/me'), ({ request }) => {
      if (!signedIn(request)) {
        return guest();
      }

      if (world().account.name === 'مدير النظام') {
        return HttpResponse.json(errors.lastSuperAdmin, { status: 409 });
      }

      world().deleted = true;

      return new HttpResponse(null, { status: 204 });
    }),

    http.post(path('/me/phone'), async ({ request }) => {
      if (!signedIn(request)) {
        return guest();
      }

      const body = (await request.json()) as { phone: string };

      if (body.phone === phone.taken) {
        return HttpResponse.json(errors.phoneTaken, { status: 409 });
      }

      const state = world();
      const expiresAt = new Date(Date.now() + state.confirmationSeconds * 1000).toISOString();

      state.pendingPhone = body.phone;
      state.attemptsLeft = 5;

      return HttpResponse.json(
        {
          data:
            state.phoneMethod === 'whatsapp'
              ? { method: 'whatsapp', expires_at: expiresAt, link: 'https://wa.me/201000000001?text=483920' }
              : { method: 'code', expires_at: expiresAt, length: phone.code.length },
        },
        { status: 201 },
      );
    }),
    http.post(path('/me/phone/confirm'), async ({ request }) => {
      if (!signedIn(request)) {
        return guest();
      }

      const { code } = (await request.json()) as { code: string };
      const state = world();

      if (code === phone.expiredCode || state.pendingPhone === null) {
        return HttpResponse.json(errors.codeExpired, { status: 422 });
      }

      if (code !== phone.code) {
        state.attemptsLeft -= 1;

        return HttpResponse.json(
          apiError('verification_code_invalid', 'كود التأكيد غير صحيح.', { attempts_left: state.attemptsLeft }),
          { status: 422 },
        );
      }

      confirmPhone(state);

      return me();
    }),

    http.put(path('/me/avatar'), async ({ request }) => {
      if (!signedIn(request)) {
        return guest();
      }

      // Read as text, not with `formData()`: under jsdom Node cannot parse a multipart body.
      const multipart = (request.headers.get('content-type') ?? '').startsWith('multipart/form-data; boundary=');
      const body = await request.text();

      if (!multipart || !/name="file"; filename="[^"]+"/.test(body)) {
        return HttpResponse.json(
          apiError('validation_failed', 'بعض البيانات المرسلة غير صحيحة.', {
            file: ['الصورة لازم تكون JPEG أو PNG أو WebP.'],
          }),
          { status: 422 },
        );
      }

      world().account = { ...world().account, avatar_url: pixel };

      return me();
    }),
    http.delete(path('/me/avatar'), ({ request }) => {
      if (!signedIn(request)) {
        return guest();
      }

      world().account = { ...world().account, avatar_url: null };

      return me();
    }),

    http.get(path('/me/notification-preferences'), ({ request }) =>
      signedIn(request) ? HttpResponse.json({ data: world().preferences }) : guest(),
    ),
    http.patch(path('/me/notification-preferences'), async ({ request }) => {
      if (!signedIn(request)) {
        return guest();
      }

      const { push } = (await request.json()) as NotificationPreferences;
      const state = world();

      state.preferences = { push: { ...state.preferences.push, ...push } };

      return HttpResponse.json({ data: state.preferences });
    }),

    ...requestHandlers(
      prefix,
      signedIn,
      () => world().account.needs_phone === true,
      () => world().requests,
    ),

    ...bookingHandlers(
      prefix,
      signedIn,
      () => world().account.needs_phone === true,
      () => world().bookings,
      () => world().publish,
    ),

    ...notificationHandlers(prefix, signedIn, () => world().notifications),

    ...publishHandlers(
      prefix,
      signedIn,
      () => world().account.needs_phone === true,
      () => world().publish,
    ),

    ...browseHandlers(
      prefix,
      signedIn,
      () => world().account.needs_phone === true,
      () => world().browse,
    ),
  ];
}
