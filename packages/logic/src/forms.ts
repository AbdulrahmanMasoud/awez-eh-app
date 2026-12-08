import { z } from './zod';

import { toWesternDigits } from './digits';
import { normalizeEgyptianMobile } from './phone';

/**
 * Form schemas shared by the website and the mobile app. A failed rule carries a key of
 * `@awez/i18n` (`form.*`), not a sentence: each app translates it. The API validates again
 * and its `errors` win; these rules only save a round trip.
 */
export type FormMessageKey =
  | 'form.nameRequired'
  | 'form.nameTooLong'
  | 'form.phoneInvalid'
  | 'form.codeLength'
  | 'form.photoType'
  | 'form.photoTooLarge';

const message = (key: FormMessageKey): { message: FormMessageKey } => ({ message: key });

export const profileSchema = z.object({
  name: z.string().trim().min(1, message('form.nameRequired')).max(255, message('form.nameTooLong')),
  district_id: z.string().nullable(),
});

export type ProfileValues = z.infer<typeof profileSchema>;

export const phoneSchema = z.object({
  phone: z
    .string()
    .refine((value) => normalizeEgyptianMobile(value) !== null, message('form.phoneInvalid'))
    .transform((value) => normalizeEgyptianMobile(value) ?? value),
});

export type PhoneValues = z.infer<typeof phoneSchema>;

/** The confirmation code: as many digits as the API said (`length`). */
export function codeSchema(length: number) {
  return z.object({
    code: z
      .string()
      .transform((value) => toWesternDigits(value).replace(/\s/g, ''))
      .refine((value) => new RegExp(`^\\d{${length}}$`).test(value), message('form.codeLength')),
  });
}

export type CodeValues = z.infer<ReturnType<typeof codeSchema>>;

/** What the API takes as a photo (its uploads rule): JPEG, PNG or WebP, up to 10 MB. */
export const photoRules = {
  types: ['image/jpeg', 'image/png', 'image/webp'],
  maxBytes: 10 * 1024 * 1024,
} as const;

export function photoProblem(file: { readonly type: string; readonly size: number }): FormMessageKey | null {
  if (!(photoRules.types as readonly string[]).includes(file.type)) {
    return 'form.photoType';
  }

  return file.size > photoRules.maxBytes ? 'form.photoTooLarge' : null;
}
