import type { Account, AppConfig, District, NotificationPreferences } from '@awez/api';

/**
 * What the API answers, for tests. Shaped by the generated types, so a backend change that
 * breaks a screen breaks its fixture first.
 */
export const appConfig = {
  minimum_app_version: '1.0.0',
  phone_confirmation: 'code',
  city: {
    id: '019ac0d2-4b1e-7c3a-8f21-5d6e7a8b9c00',
    slug: 'sadat-city',
    name_ar: 'مدينة السادات',
    name_en: 'Sadat City',
    center: { lat: 30.3625, lng: 30.5333 },
  },
  features: { urgent: true },
  support: { whatsapp: '+201000000001', whatsapp_url: 'https://wa.me/201000000001' },
  app_url: 'https://app.awezeh.com',
  media: { max_file_size_mb: 10, photos: { property: 20, provider_work: 30, place: 20, used_item: 10, request: 3 } },
  sign_in: { google: true, apple: false, phone: true },
  push: true,
} satisfies AppConfig;

export const account = {
  id: '019ac0d2-4b1e-7c3a-8f21-5d6e7a8b9c11',
  name: 'منى السيد',
  email: 'mona@example.com',
  needs_phone: true,
  avatar_url: null,
  locale: 'ar',
  district_id: null,
  is_advertiser: false,
  is_provider: false,
  created_at: '2026-12-01T09:00:00Z',
} satisfies Account;

export const districts = [
  {
    id: '019ac0d2-4b1e-7c3a-8f21-5d6e7a8b9c01',
    city_id: appConfig.city.id,
    name_ar: 'الحي الأول',
    name_en: 'First District',
  },
  {
    id: '019ac0d2-4b1e-7c3a-8f21-5d6e7a8b9c02',
    city_id: appConfig.city.id,
    name_ar: 'الحي الثاني',
    name_en: 'Second District',
  },
  {
    id: '019ac0d2-4b1e-7c3a-8f21-5d6e7a8b9c03',
    city_id: appConfig.city.id,
    name_ar: 'المنطقة السابعة',
    name_en: 'Seventh Zone',
  },
] satisfies District[];

export const notificationPreferences = {
  push: { listings: true, requests: true, bookings: true, reviews: false, account: true },
} satisfies NotificationPreferences;

/** The code the mocked API accepts, the one it calls expired, and a number another account holds. */
export const phone = {
  code: '483920',
  expiredCode: '000000',
  taken: '01000000000',
  confirmed: '+201012345678',
  /** A number the static code does not let in. */
  notAllowed: '01099999999',
  /** The WhatsApp sign-in the mocked API opens. */
  challenge: '019b2a6e-1c4d-7e2f-9a3b-4c5d6e7f8a90',
} as const;

/** A one-pixel picture, for an uploaded avatar's address. */
export const pixel =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

/** The API's one error shape. `errors` holds messages by field, or a fact such as `attempts_left`. */
export function apiError(code: string, message: string, errors: Record<string, string[] | number> = {}) {
  return { message, code, errors };
}

export const errors = {
  unauthenticated: apiError('unauthenticated', 'سجّل دخولك الأول.'),
  serverError: apiError('server_error', 'حصلت مشكلة عندنا. جرّب تاني بعد شوية.'),
  phoneTaken: apiError('phone_taken', 'هذا الرقم مؤكَّد على حساب آخر.'),
  invalidPhone: apiError('invalid_phone_number', 'رقم الموبايل غير صحيح. اكتب رقمًا مصريًا مثل 01012345678.'),
  codeExpired: apiError('verification_code_expired', 'انتهت صلاحية كود التأكيد. اطلب كودًا جديدًا.'),
  invalidToken: apiError('invalid_identity_token', 'تعذّر التحقق من تسجيل الدخول. حاول مرة أخرى.'),
  lastSuperAdmin: apiError('last_super_admin', 'لازم يفضل مدير نظام واحد على الأقل.'),
  phoneNotAllowed: apiError('phone_not_allowed', 'هذا الرقم غير مسموح له بالدخول الآن.'),
  challengeExpired: apiError('verification_code_expired', 'انتهت صلاحية كود التأكيد. اطلب كودًا جديدًا.'),
} as const;
