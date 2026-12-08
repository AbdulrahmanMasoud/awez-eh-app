import { describe, expect, it } from 'vitest';

import {
  cairoSlotToInstant,
  cairoWeekday,
  formatClock,
  formatDistance,
  roundCoordinate,
  shortMoney,
  viewingDays,
  viewingHours,
  weekFromSaturday,
} from './browse';
import { reportSchema, viewingSchema } from './browse-forms';

describe('formatDistance', () => {
  it('shows metres under a kilometre and kilometres above', () => {
    expect(formatDistance(389, 'en')).toBe('389 m');
    expect(formatDistance(1316, 'en')).toBe('1.3 km');
    expect(formatDistance(12000, 'en')).toBe('12 km');
  });

  it('keeps Western digits in Arabic', () => {
    expect(formatDistance(1316, 'ar')).toMatch(/1[.,٫]3/);
    expect(formatDistance(1316, 'ar')).toContain('كم');
  });
});

describe('roundCoordinate', () => {
  it('keeps about 100 m of a position', () => {
    expect(roundCoordinate(30.3712247)).toBe(30.371);
    expect(roundCoordinate(-0.00049)).toBe(-0);
  });
});

describe('shortMoney', () => {
  it('shortens a price for a pin on the map', () => {
    expect(shortMoney({ amount: '6500.00', currency: 'EGP' }, 'en')).toBe('6.5k');
    expect(shortMoney({ amount: '1800000.00', currency: 'EGP' }, 'en')).toBe('1.8m');
    expect(shortMoney({ amount: '950.00', currency: 'EGP' }, 'en')).toBe('950');
  });

  it('gives nothing for what is not an amount', () => {
    expect(shortMoney({ amount: 'x', currency: 'EGP' }, 'en')).toBe('');
  });
});

describe('viewing times', () => {
  const now = new Date('2026-12-08T10:00:00Z'); // 12:00 in Cairo

  it('offers today and the 30 days after, by Cairo dates', () => {
    const days = viewingDays(now);

    expect(days[0]).toBe('2026-12-08');
    expect(days).toHaveLength(31);
    expect(days.at(-1)).toBe('2027-01-07');
  });

  it('rolls to the next Cairo day late in the UTC evening', () => {
    expect(viewingDays(new Date('2026-12-08T22:30:00Z'))[0]).toBe('2026-12-09');
  });

  it('offers the hours the API takes, 9 to 20', () => {
    expect(viewingHours[0]).toBe(9);
    expect(viewingHours.at(-1)).toBe(20);
  });

  it('turns a Cairo day and hour into the instant the API reads', () => {
    // Cairo is UTC+2 in December and UTC+3 under summer time.
    expect(cairoSlotToInstant('2026-12-09', 15)).toBe('2026-12-09T13:00:00Z');
    expect(cairoSlotToInstant('2026-07-01', 9)).toBe('2026-07-01T06:00:00Z');
  });

  it('refuses a slot that is not a day and an hour', () => {
    expect(cairoSlotToInstant('tomorrow', 15)).toBeNull();
    expect(cairoSlotToInstant('2026-12-09', 25)).toBeNull();
  });

  it('asks for a day and an hour, and keeps the note short', () => {
    expect(viewingSchema.safeParse({ day: '2026-12-09', hour: '15', note: '' }).success).toBe(true);

    const missing = viewingSchema.safeParse({ day: '', hour: '', note: 'x'.repeat(501) });

    expect(missing.success).toBe(false);
    expect(missing.error?.issues.map((issue) => issue.message)).toEqual([
      'form.dayRequired',
      'form.hourRequired',
      'form.noteTooLong',
    ]);
  });
});

describe('reportSchema', () => {
  it('asks for one of the reasons the API knows', () => {
    expect(reportSchema.safeParse({ reason: 'scam', note: '' }).success).toBe(true);
    expect(reportSchema.safeParse({ reason: '', note: '' }).error?.issues[0]?.message).toBe('form.reasonRequired');
  });
});

describe('opening hours', () => {
  it('writes a wall-clock time of the API in the language', () => {
    expect(formatClock('08:00', 'en')).toBe('8:00 am');
    expect(formatClock('00:00', 'en')).toBe('12:00 am');
    expect(formatClock('21:30', 'ar')).toBe('9:30 م');
    expect(formatClock('not a time', 'en')).toBe('not a time');
  });

  it('knows the weekday in Cairo, Sunday being 0 as in the API', () => {
    // 23:30 UTC on Saturday is already Sunday in Cairo.
    expect(cairoWeekday(new Date('2026-12-05T23:30:00Z'))).toBe(0);
    expect(cairoWeekday(new Date('2026-12-05T12:00:00Z'))).toBe(6);
  });

  it('orders the week from Saturday, as the city does', () => {
    expect(weekFromSaturday).toEqual([6, 0, 1, 2, 3, 4, 5]);
  });
});
