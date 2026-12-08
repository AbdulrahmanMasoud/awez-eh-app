'use client';

import type { MessageKey } from '@awez/i18n';
import { useT } from '@awez/i18n/react';
import type { BrowseMessageKey, FormMessageKey, PublishMessageKey } from '@awez/logic';
import type { FieldError } from 'react-hook-form';

/** A schema's message is a key to translate; the API's is already a sentence. */
export function useFieldMessage(): (error: FieldError | undefined) => string | undefined {
  const t = useT();

  return (error) => {
    if (error?.message === undefined) {
      return undefined;
    }

    // Every key a schema gives is a `MessageKey`: this line stops compiling if one is missing.
    return error.type === 'api'
      ? error.message
      : t(error.message as FormMessageKey | BrowseMessageKey | PublishMessageKey satisfies MessageKey);
  };
}
