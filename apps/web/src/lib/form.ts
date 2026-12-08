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

/**
 * Puts every message of the API's `errors` on a field of the form: `lat` on the map's field,
 * `prices.0.label` on its row, and what has no field of its own is given back to be shown above
 * the button. Returns those leftover messages.
 */
export function spreadApiErrors<Values extends FieldValues>(
  error: ApiError,
  setError: UseFormSetError<Values>,
  fields: readonly string[],
  aliases: Readonly<Record<string, string>> = {},
): string[] {
  const leftover: string[] = [];

  for (const [field, messages] of Object.entries(error.errors)) {
    const message = messages[0];

    if (message === undefined) {
      continue;
    }

    const name = aliases[field] ?? aliases[field.split('.')[0] ?? field] ?? field;

    if (fields.includes(name) || fields.includes(name.split('.')[0] ?? name)) {
      setError(name as Path<Values>, { type: 'api', message });
    } else {
      leftover.push(message);
    }
  }

  return leftover;
}
