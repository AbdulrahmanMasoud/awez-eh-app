import { describe, expect, it } from 'vitest';

import { replySchema, requestSchema } from './request-forms';

const request = {
  area: 'services',
  trade_id: 't1',
  place_category_id: 'c9',
  body: 'محتاج سباك ضروري النهاردة',
  budget: '٥٠٠',
  district_id: 'd1',
  location: null,
  photos: [],
};

function problems(result: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }) {
  return Object.fromEntries((result.error?.issues ?? []).map((issue) => [issue.path.join('.'), issue.message]));
}

describe('the request form', () => {
  it('sends the trade of a craftsman request only, and the budget as plain pounds', () => {
    expect(requestSchema.parse(request)).toEqual({
      area: 'services',
      trade_id: 't1',
      body: 'محتاج سباك ضروري النهاردة',
      budget: '500',
      district_id: 'd1',
      photos: [],
    });
  });

  it('sends the category of a places request only', () => {
    expect(requestSchema.parse({ ...request, area: 'places' })).toMatchObject({ place_category_id: 'c9' });
    expect(requestSchema.parse({ ...request, area: 'places' })).not.toHaveProperty('trade_id');
  });

  it('sends neither for a used item, and leaves an empty budget out', () => {
    const body = requestSchema.parse({ ...request, area: 'marketplace', budget: '' });

    expect(body).not.toHaveProperty('trade_id');
    expect(body).not.toHaveProperty('place_category_id');
    expect(body).not.toHaveProperty('budget');
  });

  it('asks for what is missing', () => {
    expect(
      problems(requestSchema.safeParse({ ...request, area: '', body: 'قصير', budget: 'كتير', district_id: '' })),
    ).toEqual({
      area: 'form.choiceRequired',
      body: 'form.requestLength',
      budget: 'form.priceInvalid',
      district_id: 'form.districtRequired',
    });
    expect(problems(requestSchema.safeParse({ ...request, trade_id: '' }))).toEqual({
      trade_id: 'form.choiceRequired',
    });
    expect(problems(requestSchema.safeParse({ ...request, area: 'places', place_category_id: '' }))).toEqual({
      place_category_id: 'form.choiceRequired',
    });
  });

  it('takes a pin in place of a district', () => {
    expect(requestSchema.parse({ ...request, district_id: '', location: { lat: 30.37, lng: 30.51 } })).toMatchObject({
      lat: 30.37,
      lng: 30.51,
    });
  });

  it('holds the API limit of 1,000 characters', () => {
    expect(problems(requestSchema.safeParse({ ...request, body: 'ا'.repeat(1001) }))).toEqual({
      body: 'form.requestLength',
    });
  });
});

describe('the reply form', () => {
  it('sends the text and a price when there is one', () => {
    expect(replySchema.parse({ body: '  أقدر أجيلك خلال ساعة ', offered_price: '350' })).toEqual({
      body: 'أقدر أجيلك خلال ساعة',
      offered_price: '350',
    });
    expect(replySchema.parse({ body: 'تمام', offered_price: '' })).toEqual({ body: 'تمام' });
  });

  it('asks for a reply of 2 to 1,000 characters and a real price', () => {
    expect(problems(replySchema.safeParse({ body: 'ا', offered_price: '0' }))).toEqual({
      body: 'form.replyLength',
      offered_price: 'form.priceInvalid',
    });
  });
});
