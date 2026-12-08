import { z } from 'zod';

import { displayTimeZone } from './dates';
import { type AppLocale, intlLocale } from './digits';
import { type Money, toMinorUnits } from './money';

/** "389 m", "1.3 km": a distance the API measured, in the reader's language. */
export function formatDistance(meters: number, locale: AppLocale): string {
  const kilometers = meters >= 1000;

  return new Intl.NumberFormat(intlLocale(locale), {
    style: 'unit',
    unit: kilometers ? 'kilometer' : 'meter',
    unitDisplay: 'short',
    maximumFractionDigits: kilometers && meters < 10_000 ? 1 : 0,
  }).format(kilometers ? meters / 1000 : meters);
}

/** A position kept to about 100 m, as the API itself rounds what it shows: enough for "near me". */
export function roundCoordinate(value: number): number {
  return Math.round(value * 1000) / 1000;
}

/** "6.5k", "1.8m" (in English; "6.5 ألف" in Arabic): a price short enough for a pin on the map. Empty when the amount cannot be read. */
export function shortMoney(money: Money, locale: AppLocale): string {
  const minor = toMinorUnits(money.amount);

  if (minor === null) {
    return '';
  }

  // Whole units only: a pin does not show piasters. BigInt division, then a safe number.
  return new Intl.NumberFormat(intlLocale(locale), { notation: 'compact', maximumFractionDigits: 1 }).format(
    Number(minor / 100n),
  );
}

/** How far ahead the API takes a viewing, and between which Cairo hours. */
const VIEWING_AHEAD_DAYS = 30;

const CLOCK = /^(\d{2}):(\d{2})$/;

/** "08:00" of the API's opening hours (Cairo's wall clock) as the language writes it: "8:00 am". */
export function formatClock(value: string, locale: AppLocale): string {
  const match = CLOCK.exec(value);

  if (match === null) {
    return value;
  }

  // A fixed day read in UTC: the clock is shown as written, never moved by a time zone.
  const date = new Date(Date.UTC(2026, 0, 1, Number(match[1]), Number(match[2])));

  return new Intl.DateTimeFormat(intlLocale(locale), {
    timeZone: 'UTC',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Today's weekday in Cairo, 0 for Sunday, as the API numbers `hours[].weekday`. */
export function cairoWeekday(now: Date): number {
  const name = new Intl.DateTimeFormat('en-GB', { timeZone: displayTimeZone, weekday: 'short' }).format(now);

  return WEEKDAYS.indexOf(name);
}

/** The week as a calendar in Egypt shows it. */
export const weekFromSaturday: readonly number[] = [6, 0, 1, 2, 3, 4, 5];

/** The hours a viewing can start at: the API takes 09:00 to 21:00, so the last start is 20:00. */
export const viewingHours: readonly number[] = Array.from({ length: 12 }, (_, index) => index + 9);

function cairoDate(instant: Date): string {
  // `en-CA` writes a date as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', { timeZone: displayTimeZone }).format(instant);
}

/** Today and the 30 days after it as Cairo dates (`YYYY-MM-DD`): the days a viewing can be asked for. */
export function viewingDays(now: Date): string[] {
  const [year = 0, month = 1, day = 1] = cairoDate(now).split('-').map(Number);

  return Array.from({ length: VIEWING_AHEAD_DAYS + 1 }, (_, index) =>
    new Date(Date.UTC(year, month - 1, day + index)).toISOString().slice(0, 10),
  );
}

/**
 * The UTC instant of an hour on a Cairo day, as the API reads it (`2026-12-09T13:00:00Z`).
 * Cairo's offset changes with summer time, so it is asked of the calendar, not assumed.
 */
export function cairoSlotToInstant(day: string, hour: number): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isInteger(hour) || hour < 0 || hour > 23) {
    return null;
  }

  const [year = 0, month = 1, date = 1] = day.split('-').map(Number);
  const asUtc = Date.UTC(year, month - 1, date, hour);

  if (Number.isNaN(asUtc)) {
    return null;
  }

  // What Cairo's clock shows at that UTC instant tells how far ahead of UTC Cairo is then.
  const shown = new Intl.DateTimeFormat('en-GB', {
    timeZone: displayTimeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
  }).formatToParts(new Date(asUtc));
  const part = (type: string): number => Number(shown.find((entry) => entry.type === type)?.value);
  const offset = Date.UTC(part('year'), part('month') - 1, part('day'), part('hour')) - asUtc;

  return new Date(asUtc - offset).toISOString().replace('.000Z', 'Z');
}

export type BrowseMessageKey = 'form.dayRequired' | 'form.hourRequired' | 'form.noteTooLong' | 'form.reasonRequired';

const message = (key: BrowseMessageKey): { message: BrowseMessageKey } => ({ message: key });
const NOTE_MAX = 500;
const note = z.string().trim().max(NOTE_MAX, message('form.noteTooLong'));

/** A viewing request: a Cairo day, an hour, a note. The API checks the time again. */
export const viewingSchema = z.object({
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, message('form.dayRequired')),
  hour: z.string().regex(/^\d{1,2}$/, message('form.hourRequired')),
  note,
});

export type ViewingValues = z.infer<typeof viewingSchema>;

/** The reasons the API takes for a report. */
export const reportReasons = ['fake', 'scam', 'spam', 'wrong_price', 'offensive', 'other'] as const;

export type ReportReason = (typeof reportReasons)[number];

export const reportSchema = z.object({
  reason: z.enum(reportReasons, message('form.reasonRequired')),
  note,
});

export type ReportValues = z.infer<typeof reportSchema>;
