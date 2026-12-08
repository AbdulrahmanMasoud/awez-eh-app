import type {
  Block,
  Contact,
  Favorite,
  MarketplaceOptions,
  Place,
  PlacePage,
  PlacesOptions,
  Property,
  Provider,
  RealEstateOptions,
  Review,
  ServicesOptions,
  Suggestion,
  UsedItem,
} from '@awez/api';

/*
 * What the API answers for browsing, taken from the local backend's demo city and trimmed.
 * Shaped by the generated types: a backend change that breaks a screen breaks these first.
 * Phone numbers are fixtures' own, not the demo's.
 */

export const realEstateOptions = {
  purposes: [
    {
      value: 'sale',
      label_ar: 'للبيع',
      label_en: 'For sale',
    },
    {
      value: 'rent',
      label_ar: 'للإيجار',
      label_en: 'For rent',
    },
  ],
  types: [
    {
      value: 'apartment',
      label_ar: 'شقة',
      label_en: 'Apartment',
    },
    {
      value: 'villa',
      label_ar: 'فيلا',
      label_en: 'Villa',
    },
    {
      value: 'duplex',
      label_ar: 'دوبلكس',
      label_en: 'Duplex',
    },
    {
      value: 'house',
      label_ar: 'بيت',
      label_en: 'House',
    },
    {
      value: 'land',
      label_ar: 'أرض',
      label_en: 'Land',
    },
    {
      value: 'shop',
      label_ar: 'محل',
      label_en: 'Shop',
    },
    {
      value: 'office',
      label_ar: 'مكتب إداري',
      label_en: 'Office',
    },
    {
      value: 'warehouse',
      label_ar: 'مخزن',
      label_en: 'Warehouse',
    },
    {
      value: 'factory',
      label_ar: 'مصنع',
      label_en: 'Factory',
    },
  ],
  finishings: [
    {
      value: 'unfinished',
      label_ar: 'على الطوب',
      label_en: 'Unfinished',
    },
    {
      value: 'semi_finished',
      label_ar: 'نص تشطيب',
      label_en: 'Semi-finished',
    },
    {
      value: 'finished',
      label_ar: 'متشطب',
      label_en: 'Finished',
    },
    {
      value: 'luxury',
      label_ar: 'سوبر لوكس',
      label_en: 'Luxury',
    },
  ],
  rent_periods: [
    {
      value: 'monthly',
      label_ar: 'شهري',
      label_en: 'Monthly',
    },
    {
      value: 'yearly',
      label_ar: 'سنوي',
      label_en: 'Yearly',
    },
  ],
  districts: [
    {
      id: '01a21316-8a08-7e35-a43a-ee1978e3afcc',
      city_id: '01a21316-89fe-7e04-b1a8-04b622507990',
      name_ar: 'المنطقة السكنية الأولى',
      name_en: 'First Residential District',
    },
    {
      id: '01a21316-8a0d-7872-98da-821afceb06b6',
      city_id: '01a21316-89fe-7e04-b1a8-04b622507990',
      name_ar: 'المنطقة السكنية الثانية',
      name_en: 'Second Residential District',
    },
    {
      id: '01a21316-8a0f-7b7c-a741-46d55ad92190',
      city_id: '01a21316-89fe-7e04-b1a8-04b622507990',
      name_ar: 'المنطقة السكنية الرابعة',
      name_en: 'Fourth Residential District',
    },
  ],
} satisfies RealEstateOptions;

export const servicesOptions = {
  trades: [
    {
      id: '01a21316-8a29-777c-bb96-3b1d25795c32',
      slug: 'plumber',
      name_ar: 'سباك',
      name_en: 'Plumber',
      icon: 'wrench',
    },
    {
      id: '01a21316-8a2a-7f16-ab88-3a6281891d19',
      slug: 'electrician',
      name_ar: 'كهربائي',
      name_en: 'Electrician',
      icon: 'zap',
    },
    {
      id: '01a21316-8a2c-7245-88cb-ed4a1664d167',
      slug: 'carpenter',
      name_ar: 'نجار',
      name_en: 'Carpenter',
      icon: 'hammer',
    },
    {
      id: '01a21316-8a2d-7483-bf3c-d38f5ef7b7ba',
      slug: 'painter',
      name_ar: 'نقاش',
      name_en: 'Painter',
      icon: 'paint-roller',
    },
  ],
  units: [
    {
      value: 'visit',
      label_ar: 'الزيارة',
      label_en: 'per visit',
    },
    {
      value: 'hour',
      label_ar: 'الساعة',
      label_en: 'per hour',
    },
    {
      value: 'job',
      label_ar: 'المقطوعية',
      label_en: 'per job',
    },
    {
      value: 'square_meter',
      label_ar: 'المتر المربع',
      label_en: 'per square metre',
    },
  ],
  districts: [
    {
      id: '01a21316-8a08-7e35-a43a-ee1978e3afcc',
      city_id: '01a21316-89fe-7e04-b1a8-04b622507990',
      name_ar: 'المنطقة السكنية الأولى',
      name_en: 'First Residential District',
    },
    {
      id: '01a21316-8a0d-7872-98da-821afceb06b6',
      city_id: '01a21316-89fe-7e04-b1a8-04b622507990',
      name_ar: 'المنطقة السكنية الثانية',
      name_en: 'Second Residential District',
    },
    {
      id: '01a21316-8a0f-7b7c-a741-46d55ad92190',
      city_id: '01a21316-89fe-7e04-b1a8-04b622507990',
      name_ar: 'المنطقة السكنية الرابعة',
      name_en: 'Fourth Residential District',
    },
  ],
  limits: {
    trades: 5,
    service_radius_km: {
      min: 1,
      max: 30,
    },
  },
} satisfies ServicesOptions;

export const placesOptions = {
  categories: [
    {
      id: '01a21316-8a39-76e9-98ce-9ebe47357e1d',
      slug: 'restaurants',
      name_ar: 'مطاعم',
      name_en: 'Restaurants',
      icon: 'utensils',
      children: [
        {
          id: '01a21316-8a3b-72fd-a20b-bc15e47253ce',
          slug: 'popular-food',
          name_ar: 'مأكولات شعبية',
          name_en: 'Popular food',
          icon: 'soup',
        },
        {
          id: '01a21316-8a3c-7c9f-a3b3-45257c96318a',
          slug: 'grills',
          name_ar: 'مشويات',
          name_en: 'Grills',
          icon: 'flame',
        },
        {
          id: '01a21316-8a3e-72bc-9721-24399717adc8',
          slug: 'pizza',
          name_ar: 'بيتزا',
          name_en: 'Pizza',
          icon: 'pizza',
        },
        {
          id: '01a21316-8a3f-793f-b296-c6e5169a542d',
          slug: 'cafes',
          name_ar: 'كافيهات',
          name_en: 'Cafés',
          icon: 'coffee',
        },
      ],
    },
    {
      id: '01a21316-8a40-7f6c-a7b2-75c516100930',
      slug: 'pharmacies',
      name_ar: 'صيدليات',
      name_en: 'Pharmacies',
      icon: 'pill',
      children: [],
    },
    {
      id: '01a21316-8a42-7235-ac53-5cdb1f6135ea',
      slug: 'supermarkets',
      name_ar: 'سوبر ماركت',
      name_en: 'Supermarkets',
      icon: 'shopping-cart',
      children: [],
    },
  ],
  districts: [
    {
      id: '01a21316-8a08-7e35-a43a-ee1978e3afcc',
      city_id: '01a21316-89fe-7e04-b1a8-04b622507990',
      name_ar: 'المنطقة السكنية الأولى',
      name_en: 'First Residential District',
    },
    {
      id: '01a21316-8a0d-7872-98da-821afceb06b6',
      city_id: '01a21316-89fe-7e04-b1a8-04b622507990',
      name_ar: 'المنطقة السكنية الثانية',
      name_en: 'Second Residential District',
    },
    {
      id: '01a21316-8a0f-7b7c-a741-46d55ad92190',
      city_id: '01a21316-89fe-7e04-b1a8-04b622507990',
      name_ar: 'المنطقة السكنية الرابعة',
      name_en: 'Fourth Residential District',
    },
  ],
} satisfies PlacesOptions;

export const marketplaceOptions = {
  categories: [
    {
      value: 'furniture',
      label_ar: 'أثاث',
      label_en: 'Furniture',
      icon: 'sofa',
    },
    {
      value: 'appliances',
      label_ar: 'أجهزة منزلية',
      label_en: 'Home appliances',
      icon: 'washing-machine',
    },
    {
      value: 'electronics',
      label_ar: 'إلكترونيات',
      label_en: 'Electronics',
      icon: 'tv',
    },
    {
      value: 'mobiles',
      label_ar: 'موبايلات',
      label_en: 'Mobiles',
      icon: 'smartphone',
    },
  ],
  conditions: [
    {
      value: 'new',
      label_ar: 'جديد',
      label_en: 'New',
      icon: 'sparkles',
    },
    {
      value: 'like_new',
      label_ar: 'زي الجديد',
      label_en: 'Like new',
      icon: 'badge-check',
    },
    {
      value: 'good',
      label_ar: 'حالة كويسة',
      label_en: 'Good',
      icon: 'thumbs-up',
    },
    {
      value: 'fair',
      label_ar: 'مستعمل وفيه عيوب',
      label_en: 'Used, with flaws',
      icon: 'wrench',
    },
  ],
  districts: [
    {
      id: '01a21316-8a08-7e35-a43a-ee1978e3afcc',
      city_id: '01a21316-89fe-7e04-b1a8-04b622507990',
      name_ar: 'المنطقة السكنية الأولى',
      name_en: 'First Residential District',
    },
    {
      id: '01a21316-8a0d-7872-98da-821afceb06b6',
      city_id: '01a21316-89fe-7e04-b1a8-04b622507990',
      name_ar: 'المنطقة السكنية الثانية',
      name_en: 'Second Residential District',
    },
    {
      id: '01a21316-8a0f-7b7c-a741-46d55ad92190',
      city_id: '01a21316-89fe-7e04-b1a8-04b622507990',
      name_ar: 'المنطقة السكنية الرابعة',
      name_en: 'Fourth Residential District',
    },
  ],
  prohibited_items: [
    {
      name_ar: 'أسلحة',
      name_en: 'Weapons',
    },
    {
      name_ar: 'أدوية',
      name_en: 'Medicines',
    },
    {
      name_ar: 'حيوانات',
      name_en: 'Animals',
    },
    {
      name_ar: 'بضاعة مقلدة',
      name_en: 'Counterfeit goods',
    },
  ],
} satisfies MarketplaceOptions;

/** Listed through Awez Eh: no advertiser, no number, a viewing request only. */
export const brokeredProperty = {
  id: '01a21316-8aab-7989-8a1e-c2f7df9418c3',
  is_favorite: false,
  purpose: 'rent',
  type: 'duplex',
  title: 'دوبلكس للإيجار 1 غرف بالقرب من الخدمات',
  description: 'يفضل للعائلات أو الطلبة. العمارة فيها أسانسير وجراج.',
  price: {
    amount: '5500.00',
    currency: 'EGP',
  },
  rent_period: 'monthly',
  area_m2: 320,
  bedrooms: 1,
  bathrooms: 2,
  floor: 6,
  furnished: false,
  finishing: 'luxury',
  district: {
    id: '01a21316-8a16-75d7-8a1a-b7c7047d3101',
    name: 'المنطقة الصناعية',
  },
  location: {
    lat: 30.389,
    lng: 30.509,
    exact: false,
  },
  brokered: true,
  views_count: 356,
  published_at: '2026-10-09T10:31:00Z',
  photos: [],
  advertiser: {
    is_platform: true,
    name: 'عاوز إيه',
    has_confirmed_phone: true,
  },
} satisfies Property;

/** Listed by its owner, with a photo. */
export const ownerProperty = {
  id: '01a21316-8ad8-77df-a9b7-b713a9fcd4d3',
  is_favorite: false,
  purpose: 'rent',
  type: 'office',
  title: 'مكتب إداري للإيجار مساحة 50 متر موقع مميز',
  description: 'العمارة فيها أسانسير وجراج. العقار في منطقة هادئة وقريب من المدارس والمواصلات.',
  price: {
    amount: '10000.00',
    currency: 'EGP',
  },
  rent_period: 'monthly',
  area_m2: 50,
  floor: 4,
  furnished: false,
  finishing: 'unfinished',
  district: {
    id: '01a21316-8a0f-7b7c-a741-46d55ad92190',
    name: 'المنطقة السكنية الرابعة',
  },
  address_note: 'بجوار مسجد الرحمن',
  location: {
    lat: 30.399,
    lng: 30.535,
    exact: false,
  },
  brokered: false,
  views_count: 96,
  published_at: '2026-10-11T15:44:00Z',
  photos: [
    {
      id: '019ac2f1-7b00-7c11-8d2e-3f4a5b6c7d8e',
      thumb_url: 'http://localhost:8099/media/thumb.png',
      large_url: 'http://localhost:8099/media/large.png',
      width: 1600,
      height: 1200,
      processing: false,
    },
  ],
  advertiser: {
    is_platform: false,
    id: '01a21316-8a62-7887-b796-e7a752071ca3',
    name: 'عادل شعبان',
    member_since: '2026-11-25',
    has_confirmed_phone: false,
  },
} satisfies Property;

export const provider = {
  id: '01a21316-8bc8-7947-a014-23afdb1dff8f',
  is_favorite: false,
  user_id: '01a21316-8bc6-7e28-b421-3f5014d12959',
  display_name: 'أ. ياسمين عبد الرحمن',
  bio: 'دروس خصوصية لإعدادي وثانوي: رياضيات وعلوم. خبرة 3 سنة.',
  trades: [
    {
      id: '01a21316-8a37-79d7-a4ca-fb193970455b',
      slug: 'private-tutor',
      name: 'مدرس خصوصي',
      icon: 'graduation-cap',
      is_primary: true,
    },
    {
      id: '01a21316-8a32-7fdb-a13c-1633ead80278',
      slug: 'appliance-repair',
      name: 'صيانة أجهزة',
      icon: 'washing-machine',
      is_primary: false,
    },
  ],
  prices: [
    {
      id: '01a21316-8bcb-7d58-826e-d265f5c972ae',
      label: 'الحصة',
      price_from: {
        amount: '150.00',
        currency: 'EGP',
      },
      price_to: {
        amount: '300.00',
        currency: 'EGP',
      },
      unit: 'hour',
    },
  ],
  district: {
    id: '01a21316-8a08-7e35-a43a-ee1978e3afcc',
    name: 'المنطقة السكنية الأولى',
  },
  location: {
    lat: 30.414,
    lng: 30.53,
    exact: false,
  },
  service_radius_km: 14,
  years_experience: 3,
  is_available: false,
  verified: false,
  rating: {
    count: 0,
  },
  jobs_done: 0,
  badges: [],
  work_photos: [],
  member_since: '2026-11-25',
  published_at: '2026-10-09T00:11:00Z',
} satisfies Provider;

export const place = {
  id: '01a21316-8d3a-7062-97c8-c02e06355093',
  is_favorite: false,
  owner_id: '01a21316-8a69-7ddf-9709-2db8d9dc979f',
  name: 'مخابز الفردوس',
  category: {
    id: '01a21316-8a43-749f-bdd0-623aa9ca06a5',
    slug: 'bakeries',
    name: 'مخابز',
    icon: 'croissant',
  },
  district: {
    id: '01a21316-8a14-78b0-8910-c2d0c7329c70',
    name: 'المنطقة السكنية الحادية عشرة',
  },
  address_note: 'في السوق التجاري',
  location: {
    lat: 30.39174226025047,
    lng: 30.489450486732945,
    exact: true,
  },
  phone: '+201000000077',
  whatsapp: '+201185697207',
  whatsapp_url: 'https://wa.me/201000000077',
  delivers: false,
  photos: [],
  opening: {
    is_open: true,
    always_open: false,
    open_until: '2026-12-08T20:00:00Z',
    label: 'يقفل 10:00 م',
  },
  hours: [
    {
      weekday: 0,
      opens_at: '06:00',
      closes_at: '22:00',
    },
    {
      weekday: 1,
      opens_at: '06:00',
      closes_at: '22:00',
    },
    {
      weekday: 2,
      opens_at: '06:00',
      closes_at: '22:00',
    },
    {
      weekday: 3,
      opens_at: '06:00',
      closes_at: '22:00',
    },
    {
      weekday: 4,
      opens_at: '06:00',
      closes_at: '22:00',
    },
    {
      weekday: 5,
      opens_at: '06:00',
      closes_at: '12:00',
    },
    {
      weekday: 6,
      opens_at: '06:00',
      closes_at: '22:00',
    },
  ],
  has_offers: false,
  claimable: false,
  published_at: '2026-11-12T21:10:00Z',
} satisfies Place;

export const placePage = {
  id: '01a21316-8d3a-7062-97c8-c02e06355093',
  is_favorite: false,
  owner_id: '01a21316-8a69-7ddf-9709-2db8d9dc979f',
  name: 'مخابز الفردوس',
  category: {
    id: '01a21316-8a43-749f-bdd0-623aa9ca06a5',
    slug: 'bakeries',
    name: 'مخابز',
    icon: 'croissant',
  },
  district: {
    id: '01a21316-8a14-78b0-8910-c2d0c7329c70',
    name: 'المنطقة السكنية الحادية عشرة',
  },
  address_note: 'في السوق التجاري',
  location: {
    lat: 30.39174226025047,
    lng: 30.489450486732945,
    exact: true,
  },
  phone: '+201000000077',
  whatsapp_url: 'https://wa.me/201000000077',
  delivers: false,
  photos: [],
  opening: {
    is_open: true,
    always_open: false,
    open_until: '2026-12-08T20:00:00Z',
    label: 'يقفل 10:00 م',
  },
  hours: [
    {
      weekday: 0,
      opens_at: '06:00',
      closes_at: '22:00',
    },
    {
      weekday: 1,
      opens_at: '06:00',
      closes_at: '22:00',
    },
    {
      weekday: 2,
      opens_at: '06:00',
      closes_at: '22:00',
    },
    {
      weekday: 3,
      opens_at: '06:00',
      closes_at: '22:00',
    },
    {
      weekday: 4,
      opens_at: '06:00',
      closes_at: '22:00',
    },
    {
      weekday: 5,
      opens_at: '06:00',
      closes_at: '12:00',
    },
    {
      weekday: 6,
      opens_at: '06:00',
      closes_at: '22:00',
    },
  ],
  has_offers: false,
  claimable: false,
  published_at: '2026-11-12T21:10:00Z',
  items: [
    {
      items: [
        {
          id: '01a21316-8d3b-7ab0-b090-67ce8cea0c45',
          name: 'عيش فينو (١٠ أرغفة)',
          price: {
            amount: '30.00',
            currency: 'EGP',
          },
          is_available: true,
        },
        {
          id: '01a21316-8d3c-783d-9564-30d5e9d3a16f',
          name: 'كرواسون',
          price: {
            amount: '15.00',
            currency: 'EGP',
          },
          is_available: true,
        },
        {
          id: '01a21316-8d3d-754b-94f0-c883ccf7237d',
          name: 'كيلو بسكويت',
          price: {
            amount: '120.00',
            currency: 'EGP',
          },
          is_available: true,
        },
      ],
    },
  ],
  offers: [],
} satisfies PlacePage;

export const usedItem = {
  id: '01a21316-8e3e-7b60-ae61-ae7b0914525d',
  is_favorite: false,
  category: 'kids',
  title: 'عربية أطفال شيكو',
  description: 'مستعمل استعمال خفيف.',
  price: {
    amount: '1900.00',
    currency: 'EGP',
  },
  negotiable: true,
  condition: 'fair',
  district: {
    id: '01a21316-8a08-7e35-a43a-ee1978e3afcc',
    name: 'المنطقة السكنية الأولى',
  },
  views_count: 187,
  published_at: '2026-11-19T05:03:00Z',
  photos: [],
  seller: {
    id: '01a21316-8a62-7887-b796-e7a752071ca3',
    name: 'عادل شعبان',
    member_since: '2026-11-25',
    has_confirmed_phone: false,
  },
} satisfies UsedItem;

export const reviews = [
  {
    id: '019ad2c0-22bb-7c33-9d44-5e66f77a8b01',
    provider_id: provider.id,
    rating: 5,
    comment: 'شغل نضيف وفي الميعاد.',
    reviewer: { name: 'منى إ.' },
    reply: { body: 'شكرًا لحضرتك.', at: '2026-12-01T12:00:00Z' },
    edited: false,
    created_at: '2026-12-01T10:00:00Z',
  },
] satisfies Review[];

export const suggestions = [
  {
    type: 'place_category',
    id: '01a21316-8a39-76e9-98ce-9ebe47357e1d',
    text: 'مطاعم',
  },
  {
    type: 'place',
    id: '01a21316-8bd6-7bc6-8705-e3b73b68b480',
    text: 'مطعم الشبراوي',
  },
  {
    type: 'place',
    id: '01a21316-8d7b-76e5-82da-32efd274f239',
    text: 'مطعم الأصيل',
  },
  {
    type: 'provider',
    id: '01a21316-8b16-7c3d-bfd1-a52a681625c5',
    text: 'م. جمال عبد الحميد',
  },
] satisfies Suggestion[];

export const contact = { phone: '+201000000088', whatsapp_url: 'https://wa.me/201000000088' } satisfies Contact;

export const favoriteOf = (item: Property, available = true): Favorite => ({
  type: 'property',
  id: item.id ?? '',
  title: item.title ?? '',
  available,
  item,
  saved_at: '2026-12-06T09:00:00Z',
});

export const blockedAccount = {
  user_id: '019abf3c-7d2e-7a41-9c5b-2f8e1d6a4b31',
  name: 'محمود عبد الله',
  avatar_url: null,
  blocked_at: '2026-12-05T10:00:00Z',
} satisfies Block;
