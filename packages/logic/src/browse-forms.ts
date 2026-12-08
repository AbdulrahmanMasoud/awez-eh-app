import { z } from './zod';

/**
 * The viewing and report forms. Apart from `browse.ts` on purpose: a schema is built when its
 * module loads, so the small helpers a page needs at once must not carry Zod with them.
 */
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
