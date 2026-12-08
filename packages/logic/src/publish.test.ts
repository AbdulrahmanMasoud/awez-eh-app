import { describe, expect, it } from 'vitest';

import { cairoDayBounds, changedFields, cairoDayOf, poundsText } from './publish';
import {
  claimProblem,
  hoursSchema,
  itemSchema,
  offerSchema,
  placeSchema,
  propertySchema,
  providerSchema,
  usedItemSchema,
  verificationProblem,
} from './publish-forms';

const place = { lat: 30.37, lng: 30.51 };

const property = {
  purpose: 'rent',
  rent_period: 'monthly',
  type: 'apartment',
  title: 'شقة 3 غرف للإيجار',
  description: 'الدور التالت بأسانسير قريبة من المدارس',
  price: '٦٬٥٠٠',
  area_m2: '140',
  bedrooms: '3',
  bathrooms: '',
  floor: '0',
  furnished: false,
  finishing: '',
  district_id: 'd1',
  address_note: '',
  location: place,
  photos: ['u1', 'u2'],
};

describe('the property form', () => {
  it('gives the body the API takes: pounds as text, numbers as numbers, empty optionals left out', () => {
    const result = propertySchema.parse(property);

    expect(result).toEqual({
      purpose: 'rent',
      rent_period: 'monthly',
      type: 'apartment',
      title: 'شقة 3 غرف للإيجار',
      description: 'الدور التالت بأسانسير قريبة من المدارس',
      price: '6500',
      area_m2: 140,
      bedrooms: 3,
      floor: 0,
      furnished: false,
      district_id: 'd1',
      lat: 30.37,
      lng: 30.51,
      photos: ['u1', 'u2'],
    });
  });

  it('sends no rent period for a sale', () => {
    expect(propertySchema.parse({ ...property, purpose: 'sale' })).not.toHaveProperty('rent_period');
  });

  it('asks for the rent period of a rent, the pin and the district', () => {
    const result = propertySchema.safeParse({ ...property, rent_period: '', location: null, district_id: '' });

    expect(result.success).toBe(false);
    expect(result.error?.issues.map((issue) => [issue.path.join('.'), issue.message])).toEqual(
      expect.arrayContaining([
        ['rent_period', 'form.choiceRequired'],
        ['location', 'form.locationRequired'],
        ['district_id', 'form.districtRequired'],
      ]),
    );
  });

  it('refuses a price that is not pounds with up to two decimals, and a short title', () => {
    const result = propertySchema.safeParse({ ...property, price: '12.345', title: 'شقة' });

    expect(result.error?.issues.map((issue) => [issue.path.join('.'), issue.message])).toEqual(
      expect.arrayContaining([
        ['price', 'form.priceInvalid'],
        ['title', 'form.titleLength'],
      ]),
    );
  });

  it('refuses an area of zero and a floor below the lowest basement', () => {
    const result = propertySchema.safeParse({ ...property, area_m2: '0', floor: '-4' });

    expect(result.error?.issues.map((issue) => issue.path.join('.'))).toEqual(
      expect.arrayContaining(['area_m2', 'floor']),
    );
  });
});

describe('the used item form', () => {
  it('takes no pin, and a pin when there is one', () => {
    const values = {
      category: 'appliances',
      title: 'غسالة توشيبا 7 كيلو',
      description: 'مستعملة سنتين وشغالة كويس',
      price: '4500.5',
      negotiable: true,
      condition: 'good',
      district_id: 'd1',
      location: null,
      photos: [],
    };

    expect(usedItemSchema.parse(values)).toEqual({
      category: 'appliances',
      title: 'غسالة توشيبا 7 كيلو',
      description: 'مستعملة سنتين وشغالة كويس',
      price: '4500.5',
      negotiable: true,
      condition: 'good',
      district_id: 'd1',
      photos: [],
    });
    expect(usedItemSchema.parse({ ...values, location: place })).toMatchObject({ lat: 30.37, lng: 30.51 });
  });
});

describe('the place form', () => {
  const values = {
    name: 'صيدلية الشفاء',
    description: '',
    category_id: 'c1',
    district_id: 'd1',
    address_note: 'بجوار البنك',
    location: place,
    phone: '',
    whatsapp: '01012345678',
    delivers: true,
    logo: null,
    cover: 'u3',
    photos: [],
    hours: [],
  };

  it('keeps the logo and cover as upload ids, null when there is none', () => {
    expect(placeSchema.parse(values)).toEqual({
      name: 'صيدلية الشفاء',
      category_id: 'c1',
      district_id: 'd1',
      address_note: 'بجوار البنك',
      lat: 30.37,
      lng: 30.51,
      whatsapp: '01012345678',
      delivers: true,
      logo: null,
      cover: 'u3',
      photos: [],
      hours: [],
    });
  });

  it('asks for a category and a WhatsApp number that is a mobile', () => {
    const result = placeSchema.safeParse({ ...values, category_id: '', whatsapp: '0482601234' });

    expect(result.error?.issues.map((issue) => [issue.path.join('.'), issue.message])).toEqual([
      ['category_id', 'form.choiceRequired'],
      ['whatsapp', 'form.phoneInvalid'],
    ]);
  });
});

describe("a place's hours", () => {
  it('takes shifts of HH:MM, a closing time before the opening one meaning the next day', () => {
    expect(
      hoursSchema.parse({
        hours: [
          { weekday: 0, opens_at: '09:00', closes_at: '02:00' },
          { weekday: 5, opens_at: '10:00', closes_at: '10:00' },
        ],
      }),
    ).toEqual({
      hours: [
        { weekday: 0, opens_at: '09:00', closes_at: '02:00' },
        { weekday: 5, opens_at: '10:00', closes_at: '10:00' },
      ],
    });
  });

  it('refuses a shift without its times', () => {
    const result = hoursSchema.safeParse({ hours: [{ weekday: 1, opens_at: '', closes_at: '22:00' }] });

    expect(result.error?.issues[0]).toMatchObject({ path: ['hours', 0, 'opens_at'], message: 'form.timeRequired' });
  });
});

describe("a place's item and offer", () => {
  it('makes an item with an optional price', () => {
    expect(
      itemSchema.parse({
        name: 'بيتزا',
        section: 'البيتزا',
        description: '',
        price: '',
        is_available: true,
        photo: null,
      }),
    ).toEqual({ name: 'بيتزا', section: 'البيتزا', is_available: true });
  });

  it("turns an offer's Cairo days into the API's instants: from the start of the first to the end of the last", () => {
    expect(
      offerSchema.parse({
        title: 'خصم 20%',
        description: '',
        starts_on: '2026-12-10',
        ends_on: '2026-12-12',
        photo: null,
      }),
    ).toEqual({
      title: 'خصم 20%',
      starts_at: '2026-12-09T22:00:00Z',
      ends_at: '2026-12-12T21:59:59Z',
    });
  });

  it('refuses an offer that ends before it starts', () => {
    const result = offerSchema.safeParse({
      title: 'خصم',
      description: '',
      starts_on: '2026-12-12',
      ends_on: '2026-12-10',
      photo: null,
    });

    expect(result.error?.issues[0]).toMatchObject({ path: ['ends_on'], message: 'form.endBeforeStart' });
  });
});

describe('the craftsman profile', () => {
  const schema = providerSchema({ trades: 2, radius: { min: 1, max: 30 } });
  const values = {
    display_name: 'الأسطى محمود',
    bio: '',
    trade_ids: ['t1', 't2'],
    primary_trade_id: 't2',
    prices: [{ label: 'المعاينة', price_from: '100', price_to: '', unit: 'visit' }],
    district_id: 'd1',
    location: place,
    service_radius_km: '10',
    years_experience: '12',
    avatar: null,
    work_photos: ['u1'],
  };

  it('gives the body the API takes', () => {
    expect(schema.parse(values)).toEqual({
      display_name: 'الأسطى محمود',
      trade_ids: ['t1', 't2'],
      primary_trade_id: 't2',
      prices: [{ label: 'المعاينة', price_from: '100', price_to: null, unit: 'visit' }],
      district_id: 'd1',
      lat: 30.37,
      lng: 30.51,
      service_radius_km: 10,
      years_experience: 12,
      avatar: null,
      work_photos: ['u1'],
    });
  });

  it("keeps to the API's limits: trades, the radius, a range that runs upward", () => {
    const result = schema.safeParse({
      ...values,
      trade_ids: ['t1', 't2', 't3'],
      service_radius_km: '31',
      prices: [{ label: 'تركيب', price_from: '300', price_to: '200', unit: 'job' }],
    });

    expect(result.error?.issues.map((issue) => [issue.path.join('.'), issue.message])).toEqual(
      expect.arrayContaining([
        ['trade_ids', 'form.tooManyTrades'],
        ['service_radius_km', 'form.numberInvalid'],
        ['prices.0.price_to', 'form.priceRange'],
      ]),
    );
  });

  it('asks for the main trade among the chosen ones', () => {
    const result = schema.safeParse({ ...values, primary_trade_id: 't9' });

    expect(result.error?.issues[0]).toMatchObject({
      path: ['primary_trade_id'],
      message: 'form.primaryTradeRequired',
    });
  });
});

describe('files sent as they are', () => {
  const photo = { type: 'image/jpeg', size: 1000 };

  it('asks a claim for a note of 10 letters and one to three photos', () => {
    expect(claimProblem('أنا صاحب المحل', [photo])).toBeNull();
    expect(claimProblem('أنا', [photo])).toBe('form.noteLength');
    expect(claimProblem('أنا صاحب المحل', [])).toBe('form.proofRequired');
    expect(claimProblem('أنا صاحب المحل', [photo, photo, photo, photo])).toBe('form.tooManyPhotos');
    expect(claimProblem('أنا صاحب المحل', [{ type: 'image/gif', size: 10 }])).toBe('form.photoType');
  });

  it('asks a verification for both sides of the ID', () => {
    expect(verificationProblem({ id_front: photo, id_back: photo, holding_id: null })).toBeNull();
    expect(verificationProblem({ id_front: photo, id_back: null, holding_id: null })).toBe('form.idSidesRequired');
  });
});

describe('editing sends only what changed', () => {
  it('compares the bodies field by field, lists included', () => {
    expect(
      changedFields(
        { title: 'شقة', price: '7000', photos: ['a', 'b'], lat: 1, furnished: false },
        { title: 'شقة', price: '6500', photos: ['b', 'a'], lat: 1, furnished: false },
      ),
    ).toEqual({ price: '7000', photos: ['a', 'b'] });
  });

  it('sends a field that was cleared', () => {
    expect(changedFields({ title: 'x' }, { title: 'x', bedrooms: 3 })).toEqual({ bedrooms: null });
  });
});

describe('money and days back into a form', () => {
  it("writes the API's amount as the pounds a resident types", () => {
    expect(poundsText({ amount: '6500.00', currency: 'EGP' })).toBe('6500');
    expect(poundsText({ amount: '12.50', currency: 'EGP' })).toBe('12.5');
    expect(poundsText(null)).toBe('');
  });

  it("knows an instant's Cairo day, and a Cairo day's first and last second", () => {
    expect(cairoDayOf('2026-12-09T22:30:00Z')).toBe('2026-12-10');
    expect(cairoDayBounds('2026-07-01')).toEqual({ start: '2026-06-30T21:00:00Z', end: '2026-07-01T20:59:59Z' });
  });
});
