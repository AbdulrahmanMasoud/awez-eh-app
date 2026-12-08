import { describe, expect, it } from 'vitest';

import {
  urgentOfferSchema,
  rescheduleSchema,
  reviewReplySchema,
  reviewSchema,
  urgentSchema,
  visitSchema,
} from './booking-forms';

function problems(result: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }) {
  return Object.fromEntries((result.error?.issues ?? []).map((issue) => [issue.path.join('.'), issue.message]));
}

const visit = {
  day: '2026-12-12',
  hour: '15',
  note: 'تسريب في حوض المطبخ',
  address_note: 'عمارة 12، الدور التالت',
  location: null,
};

describe('booking a visit', () => {
  it('sends the Cairo hour as an instant, what it is for and where to come', () => {
    expect(visitSchema.parse(visit)).toEqual({
      scheduled_at: '2026-12-12T13:00:00Z',
      note: 'تسريب في حوض المطبخ',
      address_note: 'عمارة 12، الدور التالت',
    });
  });

  it('takes a pin instead of an address, and leaves an empty note out', () => {
    expect(visitSchema.parse({ ...visit, note: ' ', address_note: '', location: { lat: 30.37, lng: 30.51 } })).toEqual({
      scheduled_at: '2026-12-12T13:00:00Z',
      lat: 30.37,
      lng: 30.51,
    });
  });

  it('asks for a day, an hour and where to come', () => {
    expect(problems(visitSchema.safeParse({ ...visit, day: '', hour: '', address_note: '' }))).toEqual({
      day: 'form.dayRequired',
      hour: 'form.hourRequired',
      address_note: 'form.addressRequired',
    });
  });

  it('refuses a note over 500 characters and an address over 255', () => {
    expect(problems(visitSchema.safeParse({ ...visit, note: 'م'.repeat(501), address_note: 'ع'.repeat(256) }))).toEqual(
      { note: 'form.noteTooLong', address_note: 'form.textTooLong' },
    );
  });
});

describe('moving a booking to another time', () => {
  it('sends the new time and the reason', () => {
    expect(rescheduleSchema.parse({ day: '2026-12-13', hour: '10', reason: 'عندي مشوار' })).toEqual({
      scheduled_at: '2026-12-13T08:00:00Z',
      reason: 'عندي مشوار',
    });
  });

  it('asks for a reason of three characters at least', () => {
    expect(problems(rescheduleSchema.safeParse({ day: '2026-12-13', hour: '10', reason: 'لا' }))).toEqual({
      reason: 'form.reasonLength',
    });
  });
});

describe('a review and its reply', () => {
  it('sends the stars and the comment, or no comment', () => {
    expect(reviewSchema.parse({ rating: 4, comment: 'شغل نضيف' })).toEqual({ rating: 4, comment: 'شغل نضيف' });
    expect(reviewSchema.parse({ rating: 5, comment: '' })).toEqual({ rating: 5 });
  });

  it('asks for the stars', () => {
    expect(problems(reviewSchema.safeParse({ rating: 0, comment: '' }))).toEqual({ rating: 'form.ratingRequired' });
  });

  it('takes a reply of 2 to 1,000 characters', () => {
    expect(reviewReplySchema.parse({ reply: ' شكرًا ليك ' })).toEqual({ reply: 'شكرًا ليك' });
    expect(problems(reviewReplySchema.safeParse({ reply: 'ش' }))).toEqual({ reply: 'form.replyLength' });
  });
});

describe('an urgent request', () => {
  const urgent = {
    trade_id: 't1',
    note: 'تسريب مية',
    address_note: '',
    location: { lat: 30.37, lng: 30.51 },
    photos: ['u1'],
  };

  it('sends the trade, the pin and the photos', () => {
    expect(urgentSchema.parse(urgent)).toEqual({
      trade_id: 't1',
      note: 'تسريب مية',
      lat: 30.37,
      lng: 30.51,
      photos: ['u1'],
    });
  });

  it('asks for the trade and a pin', () => {
    expect(problems(urgentSchema.safeParse({ ...urgent, trade_id: '', location: null }))).toEqual({
      trade_id: 'form.choiceRequired',
      location: 'form.locationRequired',
    });
  });
});

describe("a craftsman's offer on an urgent job", () => {
  it('sends the minutes as a number, Arabic digits too, and the price as pounds', () => {
    expect(urgentOfferSchema.parse({ eta_minutes: '٢٠', price: '150' })).toEqual({ eta_minutes: 20, price: '150' });
    expect(urgentOfferSchema.parse({ eta_minutes: '25', price: '' })).toEqual({ eta_minutes: 25 });
  });

  it('asks for whole minutes', () => {
    expect(problems(urgentOfferSchema.safeParse({ eta_minutes: '', price: '' }))).toEqual({
      eta_minutes: 'form.etaInvalid',
    });
    expect(problems(urgentOfferSchema.safeParse({ eta_minutes: '2.5', price: '' }))).toEqual({
      eta_minutes: 'form.etaInvalid',
    });
  });
});
