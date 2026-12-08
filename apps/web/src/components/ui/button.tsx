import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';

const base =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-5 font-semibold disabled:opacity-60 aria-disabled:opacity-60';

const looks = {
  primary: 'bg-green text-white',
  outline: 'border border-line bg-card text-ink',
  danger: 'bg-danger text-white',
  quiet: 'text-green-dark underline-offset-4 hover:underline',
} as const;

export type ButtonLook = keyof typeof looks;

export function buttonClass(look: ButtonLook = 'primary', extra = ''): string {
  return `${base} ${looks[look]} ${extra}`.trim();
}

type ButtonProps = Omit<ComponentProps<'button'>, 'className'> & { look?: ButtonLook; className?: string };

/** The app's button: 44 px tall at least, one of four looks. */
export function Button({ look = 'primary', className = '', type = 'button', ...props }: ButtonProps): ReactNode {
  return <button type={type} className={buttonClass(look, className)} {...props} />;
}

type LinkButtonProps = Omit<ComponentProps<typeof Link>, 'className'> & { look?: ButtonLook; className?: string };

/** A link that looks like a button: for going somewhere, where a button is for doing something. */
export function LinkButton({ look = 'primary', className = '', ...props }: LinkButtonProps): ReactNode {
  return <Link className={buttonClass(look, className)} {...props} />;
}
