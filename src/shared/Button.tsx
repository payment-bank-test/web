import type { ButtonHTMLAttributes } from 'react';
import { Spinner } from './Waiting';

/** Botón principal; toma el acento del origen elegido. */
export const Button = ({
  className = '',
  loading,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean }) => (
  <button
    type="button"
    className={`h-13 w-full shrink-0 rounded-full bg-(--accent,var(--color-huila)) font-bold text-card shadow-lg shadow-ink/15 transition duration-200 enabled:hover:-translate-y-0.5 enabled:hover:shadow-xl enabled:hover:shadow-ink/25 enabled:hover:brightness-110 enabled:active:translate-y-0 enabled:active:scale-[0.98] disabled:opacity-50 ${className}`}
    {...props}
  >
    <span className="flex items-center justify-center gap-2">
      {loading && <Spinner />}
      {children}
    </span>
  </button>
);
