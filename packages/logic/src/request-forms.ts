import { z } from './zod';

import { defined, located, message, optionalPounds, pin, text } from './publish-forms';

/**
 * The request and reply forms (BUILD_PLAN W5). A request names its area, and the trade or the
 * category only for the areas that take one; the API refuses the field elsewhere, so it is not
 * sent. The API checks everything again (a phone number or a link in the text is its call) and
 * its `errors` win.
 */
export const requestSchema = z
  .object({
    area: z.string(),
    trade_id: z.string(),
    place_category_id: z.string(),
    body: text(10, 1000, 'form.requestLength'),
    budget: optionalPounds,
    district_id: z.string(),
    location: pin.nullable(),
    photos: z.array(z.string()),
  })
  .superRefine((values, context) => {
    const missing = (path: string, key: 'form.choiceRequired' | 'form.districtRequired'): void => {
      context.addIssue({ code: 'custom', path: [path], ...message(key) });
    };

    if (values.area === '') {
      missing('area', 'form.choiceRequired');
    }

    if (values.area === 'services' && values.trade_id === '') {
      missing('trade_id', 'form.choiceRequired');
    }

    if (values.area === 'places' && values.place_category_id === '') {
      missing('place_category_id', 'form.choiceRequired');
    }

    if (values.district_id === '' && values.location === null) {
      missing('district_id', 'form.districtRequired');
    }
  })
  .transform(({ area, trade_id, place_category_id, budget, district_id, location, ...values }) =>
    defined({
      area,
      trade_id: area === 'services' ? trade_id : undefined,
      place_category_id: area === 'places' ? place_category_id : undefined,
      ...values,
      budget: budget === '' ? undefined : budget,
      district_id: district_id === '' ? undefined : district_id,
      ...located(location),
    }),
  );

export type RequestFormValues = z.input<typeof requestSchema>;
export type RequestFormBody = z.output<typeof requestSchema>;

/** A reply, new or edited: its text and an optional price. */
export const replySchema = z
  .object({ body: text(2, 1000, 'form.replyLength'), offered_price: optionalPounds })
  .transform(({ body, offered_price }) =>
    defined({ body, offered_price: offered_price === '' ? undefined : offered_price }),
  );

export type ReplyFormValues = z.input<typeof replySchema>;
export type ReplyFormBody = z.output<typeof replySchema>;
