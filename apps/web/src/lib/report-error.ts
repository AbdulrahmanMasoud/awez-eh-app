/*
 * A page's uncaught error, sent to the site's own `/api/errors` (BUILD_PLAN W8), which forwards
 * it to Sentry scrubbed. A few lines instead of Sentry's browser code: no third-party script, and
 * the first-load budget stays as it was. Only when the server says reports are on
 * (`<html data-report-errors="on">`), at most five a page load, the path without its query.
 */

const maxPerPage = 5;
let sent = 0;

export type ErrorKind = 'error' | 'rejection' | 'render';

function describe(value: unknown): { message: string; stack?: string } {
  if (value instanceof Error) {
    return { message: value.message || value.name, ...(value.stack ? { stack: value.stack.slice(0, 8000) } : {}) };
  }

  return { message: typeof value === 'string' ? value : 'Non-error value thrown' };
}

export function reportError(kind: ErrorKind, value: unknown): void {
  if (document.documentElement.dataset.reportErrors !== 'on' || sent >= maxPerPage) {
    return;
  }

  sent += 1;

  const { message, stack } = describe(value);
  const body = JSON.stringify({
    kind,
    message: message.slice(0, 2000) || 'Error',
    ...(stack === undefined ? {} : { stack }),
    path: window.location.pathname,
  });

  if (!navigator.sendBeacon('/api/errors', new Blob([body], { type: 'application/json' }))) {
    void fetch('/api/errors', { method: 'POST', body, keepalive: true }).catch(() => undefined);
  }
}
