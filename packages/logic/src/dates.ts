import { type AppLocale, intlLocale } from './digits';

/** Every time is shown on Cairo's clock, whatever the device's zone (CLAUDE.md rule 6). */
export const displayTimeZone = 'Africa/Cairo';

/** A UTC instant from the API (`2026-11-25T18:30:00Z`); `null` when it is not one. */
export function parseInstant(value: string): Date | null {
  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
}

function format(value: string, locale: AppLocale, options: Intl.DateTimeFormatOptions): string {
  const date = parseInstant(value);

  return date === null
    ? value
    : new Intl.DateTimeFormat(intlLocale(locale), { timeZone: displayTimeZone, ...options }).format(date);
}

/** "25 نوفمبر 2026". */
export function formatDate(value: string, locale: AppLocale): string {
  return format(value, locale, { day: 'numeric', month: 'long', year: 'numeric' });
}

/** "8:30 م". */
export function formatTime(value: string, locale: AppLocale): string {
  return format(value, locale, { hour: 'numeric', minute: '2-digit', hour12: true });
}

/** "25 نوفمبر 2026، 8:30 م". */
export function formatDateTime(value: string, locale: AppLocale): string {
  return format(value, locale, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

/** The hour of the day in Cairo (0–23), for "good morning" and the like. */
export function cairoHour(now: Date): number {
  const hour = new Intl.DateTimeFormat('en-GB', {
    timeZone: displayTimeZone,
    hour: '2-digit',
    hourCycle: 'h23',
  }).format(now);

  return Number(hour);
}

const STEPS: readonly (readonly [Intl.RelativeTimeFormatUnit, number])[] = [
  ['year', 365 * 24 * 60 * 60],
  ['month', 30 * 24 * 60 * 60],
  ['week', 7 * 24 * 60 * 60],
  ['day', 24 * 60 * 60],
  ['hour', 60 * 60],
  ['minute', 60],
];

/** "منذ 3 ساعات", "خلال يومين": the largest whole unit between the instant and now. */
export function formatRelative(value: string, locale: AppLocale, now: Date): string {
  const date = parseInstant(value);

  if (date === null) {
    return value;
  }

  const seconds = Math.round((date.getTime() - now.getTime()) / 1000);
  const relative = new Intl.RelativeTimeFormat(intlLocale(locale), { numeric: 'auto' });

  for (const [unit, size] of STEPS) {
    if (Math.abs(seconds) >= size) {
      return relative.format(Math.trunc(seconds / size), unit);
    }
  }

  return relative.format(0, 'minute');
}
