import type { ApiError } from '@awez/api';
import type { FieldErrors, FieldValues, Path, Resolver, UseFormSetError } from 'react-hook-form';
import type { z } from 'zod';

/**
 * React Hook Form's resolver for a Zod schema of `@awez/logic`: the first problem of each
 * field, whose message is a key of `@awez/i18n` (`form.*`) for the field to translate.
 */
export function zodResolver<Input extends FieldValues, Output>(
  schema: z.ZodType<Output, Input>,
): Resolver<Input, unknown, Output> {
  return (values) => {
    const result = schema.safeParse(values);

    if (result.success) {
      return { values: result.data, errors: {} };
    }

    const errors: Record<string, { type: string; message: string }> = {};

    for (const issue of result.error.issues) {
      const field = issue.path.join('.');

      errors[field] ??= { type: issue.code, message: issue.message };
    }

    return { values: {}, errors: errors as FieldErrors<Input> };
  };
}

/**
 * Puts the API's `errors` on the form's fields. Its messages are already translated, so they
 * are marked as the API's (`type: 'api'`) and shown as they are.
 */
export function setApiErrors<Values extends FieldValues>(
  error: ApiError,
  setError: UseFormSetError<Values>,
  fields: readonly Path<Values>[],
): boolean {
  let placed = false;

  for (const field of fields) {
    const message = error.fieldError(field);

    if (message !== undefined) {
      setError(field, { type: 'api', message });
      placed = true;
    }
  }

  return placed;
}
