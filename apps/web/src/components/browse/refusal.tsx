'use client';

import { isApiError } from '@awez/api';
import { useI18n } from '@awez/i18n/react';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { buttonClass } from '@/components/ui/button';
import { ErrorNote } from '@/components/ui/notice';
import { withNext } from '@/lib/next-path';

/** What a refusal needs said: the API's words, and for `phone_required` the way to fix it. */
export function Refusal({ error }: { error: unknown }): ReactNode {
  const { t } = useI18n();

  if (isApiError(error) && error.code === 'phone_required') {
    return (
      <div className="flex flex-col gap-2">
        <ErrorNote>{error.message || t('actions.needPhone')}</ErrorNote>
        <Link
          href={withNext('/me/phone', window.location.pathname + window.location.search)}
          className={buttonClass('outline')}
        >
          {t('actions.confirmPhone')}
        </Link>
      </div>
    );
  }

  return <ErrorNote>{(isApiError(error) && error.message) || t('state.errorFallback')}</ErrorNote>;
}
