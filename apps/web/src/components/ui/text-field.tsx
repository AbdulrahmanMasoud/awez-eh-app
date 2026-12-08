import { type ComponentProps, type ReactNode, useId } from 'react';

type TextFieldProps = Omit<ComponentProps<'input'>, 'id' | 'className'> & {
  label: string;
  /** Read by a screen reader only: for a field whose heading already says what it is. */
  hideLabel?: boolean;
  error?: string | undefined;
  hint?: string | undefined;
  inputClassName?: string;
};

/** A labelled input with its error announced and tied to it. */
export function TextField({
  label,
  hideLabel = false,
  error,
  hint,
  inputClassName = '',
  ...input
}: TextFieldProps): ReactNode {
  const id = useId();
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ') || undefined;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className={hideLabel ? 'sr-only' : 'text-sm font-medium'}>
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`min-h-12 rounded-md border bg-card px-3.5 text-md ${error ? 'border-danger' : 'border-line'} ${inputClassName}`}
        {...input}
      />
      {hint ? (
        <p id={hintId} className="text-sm text-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
