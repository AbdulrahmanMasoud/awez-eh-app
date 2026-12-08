import { cairoSlotToInstant } from './browse';
import { displayTimeZone, parseInstant } from './dates';
import type { Money } from './money';

/**
 * Helpers of the publishing screens that carry no Zod (the schemas are `publish-forms.ts`).
 */

/** The API's amount ("6500.00") as the pounds a resident types ("6500"); trailing zeros go. */
export function poundsText(money: Partial<Money> | null | undefined): string {
  if (money?.amount === undefined) {
    return '';
  }

  const [units = '', fraction = ''] = money.amount.split('.');
  const kept = fraction.replace(/0+$/, '');

  return kept === '' ? units : `${units}.${kept}`;
}

function same(left: unknown, right: unknown): boolean {
  return JSON.stringify(left ?? null) === JSON.stringify(right ?? null);
}

/**
 * The fields of `next` that differ from `before`, for an edit: the API changes only what is
 * sent, and some changes send a published listing back to review, so nothing unchanged is
 * sent. A field `before` had and `next` lost is sent as `null` (cleared).
 */
export function changedFields<Body extends Record<string, unknown>>(
  next: Body,
  before: Readonly<Record<string, unknown>>,
): Partial<Body> {
  const changed: Record<string, unknown> = {};

  for (const [name, value] of Object.entries(next)) {
    if (!same(value, before[name])) {
      changed[name] = value;
    }
  }

  for (const name of Object.keys(before)) {
    if (!(name in next) && before[name] !== null && before[name] !== undefined) {
      changed[name] = null;
    }
  }

  return changed as Partial<Body>;
}

/** The Cairo day (`YYYY-MM-DD`) of an instant from the API; '' when it is not one. */
export function cairoDayOf(value: string): string {
  const instant = parseInstant(value);

  return instant === null ? '' : new Intl.DateTimeFormat('en-CA', { timeZone: displayTimeZone }).format(instant);
}

/** A Cairo day's first and last second as the API's UTC instants, for an offer's dates. */
export function cairoDayBounds(day: string): { start: string; end: string } | null {
  const start = cairoSlotToInstant(day, 0);
  const lastHour = cairoSlotToInstant(day, 23);

  if (start === null || lastHour === null) {
    return null;
  }

  const end = new Date(Date.parse(lastHour) + (59 * 60 + 59) * 1000).toISOString().replace('.000Z', 'Z');

  return { start, end };
}
