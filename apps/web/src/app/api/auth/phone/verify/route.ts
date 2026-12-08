import { resolveLocale } from '@awez/i18n';

import { serverApi } from '@/server/api';
import { signedInAnswer } from '@/server/auth';
import { typedCode, typedPhone, verifyPhoneCode } from '@/server/phone-sign-in';
import { errorResponse } from '@/server/responses';

/** Signing in with the number and its code: the token goes into the cookie, the page sees the account. */
export async function POST(request: Request): Promise<Response> {
  const body: unknown = await request.json().catch(() => null);
  const fields = typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {};
  const { phone, code } = fields;

  if (typeof phone !== 'string' || !typedPhone.test(phone) || typeof code !== 'string' || !typedCode.test(code)) {
    return errorResponse(request, 422, 'validation_failed', 'form.codeLength');
  }

  const api = serverApi({ locale: resolveLocale(request.headers.get('accept-language')) });

  return signedInAnswer(request, () => verifyPhoneCode(api, phone, code));
}
