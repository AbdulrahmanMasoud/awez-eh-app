import { z } from './zod';

import { toWesternDigits } from './digits';
import { photoProblem, type FormMessageKey } from './forms';
import { normalizeEgyptianMobile } from './phone';
import { cairoDayBounds } from './publish';

/**
 * The publishing forms: a property, a used item, a place (its hours, items and offers), a
 * craftsman profile, a claim and a verification request. Each schema reads what the screen
 * holds (text in the inputs, a pin, upload ids) and gives the body the API takes. The API checks
 * everything again and its `errors` win; these rules mirror its documented limits to save a trip.
 */
export type PublishMessageKey =
  | 'form.choiceRequired'
  | 'form.titleLength'
  | 'form.descriptionLength'
  | 'form.priceInvalid'
  | 'form.priceRange'
  | 'form.numberInvalid'
  | 'form.districtRequired'
  | 'form.locationRequired'
  | 'form.textTooLong'
  | 'form.nameLength'
  | 'form.timeRequired'
  | 'form.dayRequired'
  | 'form.endBeforeStart'
  | 'form.tradesRequired'
  | 'form.tooManyTrades'
  | 'form.primaryTradeRequired'
  | 'form.labelRequired'
  | 'form.noteLength'
  | 'form.proofRequired'
  | 'form.tooManyPhotos'
  | 'form.idSidesRequired'
  | 'form.phoneInvalid'
  | 'form.requestLength'
  | 'form.replyLength'
  | 'form.noteTooLong'
  | 'form.hourRequired'
  | 'form.addressRequired'
  | 'form.reasonLength'
  | 'form.ratingRequired'
  | 'form.etaInvalid';

export const message = (key: PublishMessageKey): { message: PublishMessageKey } => ({ message: key });

/** The pin a map gives. */
export interface Pin {
  readonly lat: number;
  readonly lng: number;
}

export const pin = z.object({ lat: z.number(), lng: z.number() });

export const required = (key: PublishMessageKey) => z.string().trim().min(1, message(key));

export const text = (min: number, max: number, key: PublishMessageKey) =>
  z.string().trim().min(min, message(key)).max(max, message(key));

export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, message('form.textTooLong'))
    .transform((value) => (value === '' ? undefined : value));

/** Pounds as a resident types them ("٦٬٥٠٠", "6,500.5"), sent as plain text: no float holds them. */
const MAX_POUNDS = 999_999_999_999;

function cleanPounds(value: string): string {
  return toWesternDigits(value)
    .replace(/[\s,٬]/g, '')
    .replace('٫', '.');
}

function isPounds(value: string): boolean {
  if (!/^\d{1,12}(\.\d{1,2})?$/.test(value)) {
    return false;
  }

  const units = Number(value.split('.')[0]);

  return units <= MAX_POUNDS && /[1-9]/.test(value) && Number(value) >= 1;
}

const pounds = z.string().transform(cleanPounds).refine(isPounds, message('form.priceInvalid'));

export const optionalPounds = z
  .string()
  .transform(cleanPounds)
  .refine((value) => value === '' || isPounds(value), message('form.priceInvalid'));

/** A whole number typed in a box; '' when left empty (then `undefined`). */
function wholeNumber(min: number, max: number, isRequired: boolean) {
  return z
    .string()
    .transform((value) => toWesternDigits(value).trim())
    .refine(
      (value) => (value === '' ? !isRequired : /^-?\d+$/.test(value) && Number(value) >= min && Number(value) <= max),
      message('form.numberInvalid'),
    )
    .transform((value) => (value === '' ? undefined : Number(value)));
}

const photos = z.array(z.string());

/** A body without its `undefined` keys: a key the user left empty is not sent at all. */
type Defined<Body> = { [Key in keyof Body as undefined extends Body[Key] ? never : Key]: Body[Key] } & {
  [Key in keyof Body as undefined extends Body[Key] ? Key : never]?: Exclude<Body[Key], undefined>;
};

export function defined<Body extends Record<string, unknown>>(body: Body): Defined<Body> {
  return Object.fromEntries(Object.entries(body).filter(([, value]) => value !== undefined)) as Defined<Body>;
}

export function located(location: Pin | null): { lat?: number; lng?: number } {
  return location === null ? {} : { lat: location.lat, lng: location.lng };
}

export const requiredPin = pin.nullable().refine((value) => value !== null, message('form.locationRequired'));

export const propertySchema = z
  .object({
    purpose: required('form.choiceRequired'),
    rent_period: z.string(),
    type: required('form.choiceRequired'),
    title: text(5, 120, 'form.titleLength'),
    description: text(10, 5000, 'form.descriptionLength'),
    price: pounds,
    area_m2: wholeNumber(1, 1_000_000, true),
    bedrooms: wholeNumber(0, 50, false),
    bathrooms: wholeNumber(0, 50, false),
    floor: wholeNumber(-3, 200, false),
    furnished: z.boolean(),
    finishing: z.string(),
    district_id: required('form.districtRequired'),
    address_note: optionalText(255),
    location: requiredPin,
    photos,
  })
  .superRefine((values, context) => {
    if (values.purpose === 'rent' && values.rent_period === '') {
      context.addIssue({ code: 'custom', path: ['rent_period'], ...message('form.choiceRequired') });
    }
  })
  .transform(({ location, rent_period, finishing, ...values }) =>
    defined({
      ...values,
      rent_period: values.purpose === 'rent' ? rent_period : undefined,
      finishing: finishing === '' ? undefined : finishing,
      ...located(location),
    }),
  );

export type PropertyFormValues = z.input<typeof propertySchema>;
export type PropertyFormBody = z.output<typeof propertySchema>;

export const usedItemSchema = z
  .object({
    category: required('form.choiceRequired'),
    title: text(5, 120, 'form.titleLength'),
    description: text(10, 3000, 'form.descriptionLength'),
    price: pounds,
    negotiable: z.boolean(),
    condition: required('form.choiceRequired'),
    district_id: required('form.districtRequired'),
    location: pin.nullable(),
    photos,
  })
  .transform(({ location, ...values }) => defined({ ...values, ...located(location) }));

export type UsedItemFormValues = z.input<typeof usedItemSchema>;
export type UsedItemFormBody = z.output<typeof usedItemSchema>;

const mobile = z
  .string()
  .trim()
  .refine((value) => value === '' || normalizeEgyptianMobile(value) !== null, message('form.phoneInvalid'))
  .transform((value) => (value === '' ? undefined : value));

const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, message('form.timeRequired'));

const shifts = z
  .array(z.object({ weekday: z.number().int().min(0).max(6), opens_at: clock, closes_at: clock }))
  .max(21);

/** A place's week: shifts of Cairo wall-clock times, Sunday being 0 as in the API. */
export const hoursSchema = z.object({ hours: shifts });

/**
 * A place. Its week (`hours`) goes with a new place; an existing one sets it on its own
 * (`PUT /places/{id}/hours`), so an edit leaves `hours` out.
 */
export const placeSchema = z
  .object({
    name: text(2, 120, 'form.nameLength'),
    description: optionalText(2000),
    category_id: required('form.choiceRequired'),
    district_id: required('form.districtRequired'),
    address_note: optionalText(255),
    location: requiredPin,
    phone: optionalText(32),
    whatsapp: mobile,
    delivers: z.boolean(),
    logo: z.string().nullable(),
    cover: z.string().nullable(),
    photos,
    hours: shifts,
  })
  .transform(({ location, ...values }) => defined({ ...values, ...located(location) }));

export type PlaceFormValues = z.input<typeof placeSchema>;
export type PlaceFormBody = z.output<typeof placeSchema>;

export type HoursValues = z.infer<typeof hoursSchema>;
export type Shift = HoursValues['hours'][number];

export const itemSchema = z
  .object({
    name: text(1, 120, 'form.nameLength'),
    section: optionalText(60),
    description: optionalText(500),
    price: optionalPounds,
    is_available: z.boolean(),
    photo: z.string().nullable(),
  })
  .transform(({ price, photo, ...values }) =>
    defined({ ...values, price: price === '' ? undefined : price, photo: photo ?? undefined }),
  );

export type ItemFormValues = z.input<typeof itemSchema>;

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, message('form.dayRequired'));

/** An offer runs from the start of its first Cairo day to the end of its last. */
export const offerSchema = z
  .object({
    title: text(2, 120, 'form.titleLength'),
    description: optionalText(1000),
    starts_on: day,
    ends_on: day,
    photo: z.string().nullable(),
  })
  .superRefine((values, context) => {
    if (values.ends_on < values.starts_on) {
      context.addIssue({ code: 'custom', path: ['ends_on'], ...message('form.endBeforeStart') });
    }
  })
  .transform(({ starts_on, ends_on, photo, ...values }) =>
    defined({
      ...values,
      starts_at: cairoDayBounds(starts_on)?.start ?? starts_on,
      ends_at: cairoDayBounds(ends_on)?.end ?? ends_on,
      photo: photo ?? undefined,
    }),
  );

export type OfferFormValues = z.input<typeof offerSchema>;

/** What the API allows a craftsman (`GET /services/options` `limits`). */
export interface ProviderLimits {
  readonly trades: number;
  readonly radius: { readonly min: number; readonly max: number };
}

const priceLine = z
  .object({
    label: text(1, 80, 'form.labelRequired'),
    price_from: optionalPounds,
    price_to: optionalPounds,
    unit: required('form.choiceRequired'),
  })
  .superRefine((line, context) => {
    if (line.price_from !== '' && line.price_to !== '' && Number(line.price_to) < Number(line.price_from)) {
      context.addIssue({ code: 'custom', path: ['price_to'], ...message('form.priceRange') });
    }
  })
  .transform((line) => ({
    label: line.label,
    price_from: line.price_from === '' ? null : line.price_from,
    price_to: line.price_to === '' ? null : line.price_to,
    unit: line.unit,
  }));

export function providerSchema(limits: ProviderLimits) {
  return z
    .object({
      display_name: text(3, 80, 'form.nameLength'),
      bio: optionalText(2000),
      trade_ids: z
        .array(z.string())
        .min(1, message('form.tradesRequired'))
        .max(limits.trades, message('form.tooManyTrades')),
      primary_trade_id: z.string(),
      prices: z.array(priceLine).max(20),
      district_id: required('form.districtRequired'),
      location: requiredPin,
      service_radius_km: wholeNumber(limits.radius.min, limits.radius.max, true),
      years_experience: wholeNumber(0, 70, false),
      avatar: z.string().nullable(),
      work_photos: photos,
    })
    .refine((values) => values.trade_ids.includes(values.primary_trade_id), {
      path: ['primary_trade_id'],
      ...message('form.primaryTradeRequired'),
    })
    .transform(({ location, ...values }) => defined({ ...values, ...located(location) }));
}

export type ProviderFormValues = z.input<ReturnType<typeof providerSchema>>;
export type ProviderFormBody = z.output<ReturnType<typeof providerSchema>>;

interface FileLike {
  readonly type: string;
  readonly size: number;
}

/** The API's rule for a claim: a note of 10 to 1,000 letters and one to three photos. */
export function claimProblem(note: string, proof: readonly FileLike[]): PublishMessageKey | FormMessageKey | null {
  const length = note.trim().length;

  if (length < 10 || length > 1000) {
    return 'form.noteLength';
  }

  if (proof.length === 0) {
    return 'form.proofRequired';
  }

  if (proof.length > 3) {
    return 'form.tooManyPhotos';
  }

  return proof.map(photoProblem).find((problem) => problem !== null) ?? null;
}

/** Both sides of the national ID are needed; the photo holding it is optional. */
export function verificationProblem(files: {
  readonly id_front: FileLike | null;
  readonly id_back: FileLike | null;
  readonly holding_id: FileLike | null;
}): PublishMessageKey | FormMessageKey | null {
  if (files.id_front === null || files.id_back === null) {
    return 'form.idSidesRequired';
  }

  return (
    [files.id_front, files.id_back, files.holding_id]
      .filter((file): file is FileLike => file !== null)
      .map(photoProblem)
      .find((problem) => problem !== null) ?? null
  );
}
