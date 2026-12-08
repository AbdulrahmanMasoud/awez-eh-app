import { type AppConfig, dataOf, isApiError } from '@awez/api';
import type { Locale } from '@awez/i18n';
import { cache } from 'react';

import { serverApi } from './api';

export type HomeData =
  | { readonly ok: true; readonly config: AppConfig }
  | { readonly ok: false; readonly message: string; readonly unreachable: boolean };

/**
 * What the home page asks the API as a guest. Asked once per request, however many parts of
 * the page read it. A failure is data, not an exception: the page draws it with a retry.
 */
export const loadHome = cache(async (locale: Locale): Promise<HomeData> => {
  try {
    return { ok: true, config: dataOf(await serverApi({ locale }).GET('/api/v1/app/config')) };
  } catch (error) {
    if (isApiError(error)) {
      return { ok: false, message: error.message, unreachable: error.isNetwork };
    }

    throw error;
  }
});
