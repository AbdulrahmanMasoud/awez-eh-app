import { describe, expect, it } from 'vitest';
import { cairoHour, formatDate, formatDateTime, formatRelative, formatTime, parseInstant } from './dates';
import { formatNumber, intlLocale } from './digits';

describe('digits', () => {
  it('uses Western digits in both languages', () => {
    expect(intlLocale('ar')).toBe('ar-EG-u-nu-latn');
    expect(formatNumber(1234567, 'ar')).toBe('1,234,567');
    expect(formatNumber(1234567, 'en')).toBe('1,234,567');
  });
});

describe('times from the API', () => {
  // 18:30 UTC is 20:30 in Cairo (UTC+2, no daylight saving in late November).
  const instant = '2026-11-25T18:30:00Z';

  it('shows the Cairo clock, not UTC and not the device zone', () => {
    expect(formatTime(instant, 'en')).toMatch(/^8:30\s?pm$/i);
    expect(formatTime(instant, 'ar')).toBe('8:30 م');
  });

  it('moves the date when Cairo is already in the next day', () => {
    expect(formatDate('2026-11-25T22:30:00Z', 'en')).toBe('26 November 2026');
    expect(formatDate('2026-11-25T22:30:00Z', 'ar')).toBe('26 نوفمبر 2026');
  });

  it('follows daylight saving in summer (UTC+3)', () => {
    expect(formatTime('2026-07-10T18:30:00Z', 'en')).toMatch(/^9:30\s?pm$/i);
  });

  it('shows a date with its time', () => {
    expect(formatDateTime(instant, 'en')).toMatch(/25 November 2026.*8:30/);
  });

  it('gives the hour of the day in Cairo', () => {
    expect(cairoHour(new Date('2026-11-25T08:10:00Z'))).toBe(10);
    expect(cairoHour(new Date('2026-11-25T22:10:00Z'))).toBe(0);
  });

  it('returns what it was given when it is not an instant', () => {
    expect(parseInstant('soon')).toBeNull();
    expect(formatDate('soon', 'ar')).toBe('soon');
    expect(formatRelative('soon', 'ar', new Date())).toBe('soon');
  });
});

describe('relative times', () => {
  const now = new Date('2026-11-25T12:00:00Z');

  it.each([
    ['2026-11-25T09:00:00Z', '3 hours ago'],
    ['2026-11-25T11:15:00Z', '45 minutes ago'],
    ['2026-11-23T12:00:00Z', '2 days ago'],
    ['2026-11-26T12:00:00Z', 'tomorrow'],
    ['2026-11-25T11:59:40Z', 'this minute'],
    ['2026-09-25T12:00:00Z', '2 months ago'],
  ])('%s is "%s"', (value, text) => {
    expect(formatRelative(value, 'en', now)).toBe(text);
  });

  it('speaks Arabic', () => {
    expect(formatRelative('2026-11-25T09:00:00Z', 'ar', now)).toBe('قبل 3 ساعات');
  });
});
