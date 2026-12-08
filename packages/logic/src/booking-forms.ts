import { z } from './zod';

import { cairoSlotToInstant } from './browse';
import {
  defined,
  located,
  message,
  optionalPounds,
  optionalText,
  pin,
  required,
  requiredPin,
  text,
} from './publish-forms';
import { toWesternDigits } from './digits';

/**
 * The booking, urgent and review forms (BUILD_PLAN W6). A time is a Cairo day and hour, sent as
 * the instant the API expects; the API checks it again (later than now, within its days, between
 * its hours) and its `errors` win, as they do for the text it filters for phone numbers and links.
 */
const NOTE_MAX = 500;
const ADDRESS_MAX = 255;
const REVIEW_MAX = 1000;

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, message('form.dayRequired'));
const hour = z.string().regex(/^\d{1,2}$/, message('form.hourRequired'));
const note = z
  .string()
  .trim()
  .max(NOTE_MAX, message('form.noteTooLong'))
  .transform((value) => (value === '' ? undefined : value));

/** The instant of a Cairo day and hour; a day or an hour that is not one is the schema's to say. */
function instantOf(values: { day: string; hour: string }): string {
  return cairoSlotToInstant(values.day, Number(values.hour)) ?? '';
}

/** A craftsman's visit: when, what for, and where to come (an address, a pin, or both). */
export const visitSchema = z
  .object({ day, hour, note, address_note: optionalText(ADDRESS_MAX), location: pin.nullable() })
  .superRefine((values, context) => {
    if (values.address_note === undefined && values.location === null) {
      context.addIssue({ code: 'custom', path: ['address_note'], ...message('form.addressRequired') });
    }
  })
  .transform(({ day: visitDay, hour: visitHour, note: visitNote, address_note, location }) =>
    defined({
      scheduled_at: instantOf({ day: visitDay, hour: visitHour }),
      note: visitNote,
      address_note,
      ...located(location),
    }),
  );

export type VisitFormValues = z.input<typeof visitSchema>;
export type VisitFormBody = z.output<typeof visitSchema>;

/** Another time for a booking, with the reason the other side reads. */
export const rescheduleSchema = z
  .object({ day, hour, reason: text(3, NOTE_MAX, 'form.reasonLength') })
  .transform(({ reason, ...time }) => ({ scheduled_at: instantOf(time), reason }));

export type RescheduleFormValues = z.input<typeof rescheduleSchema>;
export type RescheduleFormBody = z.output<typeof rescheduleSchema>;

/** The optional reason of a move (decline, cancel, no-show). */
export const moveNoteSchema = z.object({ note }).transform((values) => defined(values));

export type MoveNoteValues = z.input<typeof moveNoteSchema>;

/** A review of a completed visit: one to five stars and an optional comment. */
export const reviewSchema = z
  .object({
    rating: z.number().int().min(1, message('form.ratingRequired')).max(5, message('form.ratingRequired')),
    comment: optionalText(REVIEW_MAX),
  })
  .transform((values) => defined(values));

export type ReviewFormValues = z.input<typeof reviewSchema>;
export type ReviewFormBody = z.output<typeof reviewSchema>;

/** The craftsman's one reply to a review. */
export const reviewReplySchema = z.object({ reply: text(2, REVIEW_MAX, 'form.replyLength') });

export type ReviewReplyValues = z.input<typeof reviewReplySchema>;

/** "A craftsman in 30 minutes": the trade, the problem, a pin (always), an address note, photos. */
export const urgentSchema = z
  .object({
    trade_id: required('form.choiceRequired'),
    note,
    address_note: optionalText(ADDRESS_MAX),
    location: requiredPin,
    photos: z.array(z.string()),
  })
  .transform(({ location, ...values }) => defined({ ...values, ...located(location) }));

export type UrgentFormValues = z.input<typeof urgentSchema>;
export type UrgentFormBody = z.output<typeof urgentSchema>;

/** A craftsman's offer: whole minutes to arrive (the API says its range) and a price or none. */
export const urgentOfferSchema = z
  .object({
    eta_minutes: z
      .string()
      .transform((value) => toWesternDigits(value).trim())
      .refine((value) => /^\d{1,3}$/.test(value) && Number(value) > 0, message('form.etaInvalid'))
      .transform(Number),
    price: optionalPounds,
  })
  .transform(({ eta_minutes, price }) => defined({ eta_minutes, price: price === '' ? undefined : price }));

export type UrgentOfferValues = z.input<typeof urgentOfferSchema>;
export type UrgentOfferBody = z.output<typeof urgentOfferSchema>;
