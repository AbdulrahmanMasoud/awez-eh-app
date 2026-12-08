'use client';

import { type ComponentProps, type ReactNode, useId } from 'react';

import { ErrorNote } from '@/components/ui/notice';

export interface Choice {
  readonly value: string;
  readonly label: string;
}

/** One of the API's options as the demo's chips; a required choice cannot be cleared. */
export function ChoiceChips({
  label,
  choices,
  value,
  onChange,
  error,
  hint,
}: {
  label: string;
  choices: readonly Choice[];
  value: string;
  onChange: (value: string) => void;
  error?: string | undefined;
  hint?: string;
}): ReactNode {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-medium">{label}</legend>
      {hint ? <p className="text-xs text-muted">{hint}</p> : null}
      <div className="flex flex-wrap gap-2">
        {choices.map((choice) => (
          <Chip key={choice.value} on={choice.value === value} onClick={() => onChange(choice.value)}>
            {choice.label}
          </Chip>
        ))}
      </div>
      {error ? <ErrorNote>{error}</ErrorNote> : null}
    </fieldset>
  );
}

/** Several of the API's options at once (a craftsman's trades). */
export function ManyChips({
  label,
  choices,
  values,
  onChange,
  error,
  hint,
}: {
  label: string;
  choices: readonly Choice[];
  values: readonly string[];
  onChange: (values: string[]) => void;
  error?: string | undefined;
  hint?: string;
}): ReactNode {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-medium">{label}</legend>
      {hint ? <p className="text-xs text-muted">{hint}</p> : null}
      <div className="flex flex-wrap gap-2">
        {choices.map((choice) => {
          const on = values.includes(choice.value);

          return (
            <Chip
              key={choice.value}
              on={on}
              onClick={() =>
                onChange(on ? values.filter((value) => value !== choice.value) : [...values, choice.value])
              }
            >
              {choice.label}
            </Chip>
          );
        })}
      </div>
      {error ? <ErrorNote>{error}</ErrorNote> : null}
    </fieldset>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }): ReactNode {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`min-h-11 rounded-full border px-4 text-sm font-medium ${
        on ? 'border-green bg-green text-white' : 'border-line bg-card text-ink'
      }`}
    >
      {children}
    </button>
  );
}

type TextAreaProps = Omit<ComponentProps<'textarea'>, 'id' | 'className'> & {
  label: string;
  error?: string | undefined;
  hint?: string | undefined;
};

/** A labelled box for a longer text, its error tied to it. */
export function TextArea({ label, error, hint, ...area }: TextAreaProps): ReactNode {
  const id = useId();
  const describedBy = [error ? `${id}-error` : null, hint ? `${id}-hint` : null].filter(Boolean).join(' ') || undefined;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <textarea
        id={id}
        rows={4}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`min-h-28 rounded-md border bg-card px-3.5 py-3 text-md ${error ? 'border-danger' : 'border-line'}`}
        {...area}
      />
      {hint ? (
        <p id={`${id}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

type SwitchProps = Omit<ComponentProps<'input'>, 'type' | 'id' | 'className'> & { label: string; hint?: string };

/** A yes/no as the demo's card with a box to tick. */
export function Switch({ label, hint, ...input }: SwitchProps): ReactNode {
  const id = useId();

  return (
    <label
      htmlFor={id}
      className="flex min-h-12 cursor-pointer items-center gap-3 rounded-md border border-line bg-card px-3.5 py-2"
    >
      <input id={id} type="checkbox" className="size-5 accent-green" {...input} />
      <span className="flex flex-col">
        <span className="font-medium">{label}</span>
        {hint ? <span className="text-xs text-muted">{hint}</span> : null}
      </span>
    </label>
  );
}

/** A form's part under its own heading, as the demo's cards. */
export function Section({ title, children }: { title?: string; children: ReactNode }): ReactNode {
  return (
    <section className="flex flex-col gap-4 rounded-lg bg-card p-4.5">
      {title ? <h2 className="font-semibold">{title}</h2> : null}
      {children}
    </section>
  );
}
