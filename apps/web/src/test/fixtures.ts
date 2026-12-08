import type { Account, AppConfig } from '@awez/api';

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

/** The API's one error shape. */
export function apiError(code: string, message: string, errors: Record<string, string[]> = {}) {
  return { message, code, errors };
}

export const errors = {
  unauthenticated: apiError('unauthenticated', 'سجّل دخولك الأول.'),
  serverError: apiError('server_error', 'حصلت مشكلة عندنا. جرّب تاني بعد شوية.'),
} as const;
