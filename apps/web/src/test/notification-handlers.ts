import type { AppNotification, DeviceTokenBody, NotificationsRead } from '@awez/api';
import { http, HttpResponse, type HttpHandler } from 'msw';

import { errors } from './fixtures.ts';
import {
  bookingConfirmed,
  listingApproved,
  offerArrived,
  olderNotice,
  reviewReceived,
} from './notification-fixtures.ts';

/** What the notifications change in the mocked API (W7). */
export interface NotificationWorld {
  /** The first page, newest first. */
  rows: AppNotification[];
  /** The page behind the first page's cursor. */
  older: AppNotification[];
  /** The list answers 500. */
  listFails: boolean;
  /** The tokens this device handed over, newest last. */
  deviceTokens: DeviceTokenBody[];
}

export function newNotificationWorld(): NotificationWorld {
  return {
    rows: [offerArrived, bookingConfirmed, reviewReceived, listingApproved].map((row) => ({ ...row })),
    older: [{ ...olderNotice }],
    listFails: false,
    deviceTokens: [],
  };
}

const olderCursor = 'eyJjcmVhdGVkX2F0IjoiMjAyNi0xMi0wMSJ9';

export function unreadOf(world: NotificationWorld): number {
  return [...world.rows, ...world.older].filter((row) => row.read_at === null || row.read_at === undefined).length;
}

export function notificationHandlers(
  prefix: string,
  signedIn: (request: Request) => boolean,
  world: () => NotificationWorld,
): HttpHandler[] {
  const path = (rest: string) => `*${prefix}${rest}`;
  const guest = () => HttpResponse.json(errors.unauthenticated, { status: 401 });

  return [
    http.get(path('/me/notifications'), ({ request }) => {
      if (!signedIn(request)) {
        return guest();
      }

      const state = world();

      if (state.listFails) {
        return HttpResponse.json(errors.serverError, { status: 500 });
      }

      const older = new URL(request.url).searchParams.get('cursor') === olderCursor;
      const next = !older && state.older.length > 0 ? olderCursor : null;

      return HttpResponse.json({
        data: older ? state.older : state.rows,
        links: {},
        meta: { next_cursor: next, prev_cursor: null, per_page: 20 },
      });
    }),

    http.post(path('/me/notifications/read'), async ({ request }) => {
      if (!signedIn(request)) {
        return guest();
      }

      const body = (await request.json()) as NotificationsRead;
      const state = world();
      const now = '2026-12-08T10:00:00Z';

      for (const row of [...state.rows, ...state.older]) {
        if (
          (row.read_at === null || row.read_at === undefined) &&
          (body.all === true || body.ids?.includes(row.id ?? '') === true)
        ) {
          row.read_at = now;
        }
      }

      return HttpResponse.json({ data: { unread: unreadOf(state) } });
    }),

    http.put(path('/me/device-token'), async ({ request }) => {
      if (!signedIn(request)) {
        return guest();
      }

      const body = (await request.json()) as DeviceTokenBody;

      world().deviceTokens.push(body);

      return HttpResponse.json({
        data: { platform: body.platform, app_version: body.app_version ?? null, last_used_at: '2026-12-08T10:00:00Z' },
      });
    }),
  ];
}
