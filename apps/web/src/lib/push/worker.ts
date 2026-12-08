import { sitePathOf } from '../redirects';

/*
 * What the service worker does with a push (BUILD_PLAN W7), as plain functions it calls, so
 * they are tested here. The backend sends Firebase's message: `notification { title, body }`
 * and `data { kind, id, route, notification_id }`, `route` being the API's path of the screen.
 */

/** What a notification remembers until it is tapped. */
export interface PushTarget {
  /** The screen on this site. */
  readonly url: string;
  /** The notification's id in the API, to mark it read. */
  readonly id: string | null;
}

export interface ShownPush {
  readonly title: string;
  readonly options: {
    readonly body: string;
    /** A newer push about the same notification replaces the older one. */
    readonly tag?: string;
    readonly icon: string;
    readonly badge: string;
    readonly data: PushTarget;
  };
}

/** Told to the open pages, so their lists and counts are read again. */
export const pushMessage = 'awez:push';

function text(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() !== '' ? value : undefined;
}

/** A path on this site: `/x`, never `//host` (another site) or `/\\host`. */
function isLocalPath(value: string | undefined): value is string {
  return value !== undefined && /^\/(?![/\\])/.test(value);
}

function record(value: unknown): Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
}

/** The notification to show for a push's payload; none when it carries no title. */
export function notificationOf(payload: unknown): ShownPush | null {
  const message = record(payload);
  const notification = record(message.notification);
  const data = record(message.data);
  const title = text(notification.title);

  if (title === undefined) {
    return null;
  }

  const id = text(data.notification_id) ?? null;
  const route = text(data.route);

  return {
    title,
    options: {
      body: text(notification.body) ?? '',
      ...(id === null ? {} : { tag: id }),
      icon: '/icons/icon-192.png',
      badge: '/icons/favicon-48.png',
      data: { url: isLocalPath(route) ? sitePathOf(route) : '/notifications', id },
    },
  };
}

/** What a tapped notification remembered, read defensively: it was stored by an older worker too. */
export function targetOf(data: unknown): PushTarget {
  const target = record(data);
  const url = text(target.url);

  return { url: isLocalPath(url) ? url : '/notifications', id: text(target.id) ?? null };
}

/** The proxy's address for marking it read: the session cookie goes with it, the token stays on the server. */
export const markReadPath = '/api/proxy/v1/me/notifications/read';
