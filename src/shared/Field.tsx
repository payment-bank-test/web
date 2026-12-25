import type { InputHTMLAttributes, ReactNode, Ref, SelectHTMLAttributes } from 'react';

const box =
  'h-11.5 w-full rounded-2xl border border-soft/60 bg-bone px-4 text-base outline-offset-2 transition-colors hover:border-ink aria-invalid:border-huila';

type Props = { label: string; error?: string; ref?: Ref<HTMLInputElement>; adornment?: ReactNode };

export const Field = ({
  label,
  error,
  adornment,
  className = '',
  ...input
}: Props & InputHTMLAttributes<HTMLInputElement>) => (
  <label className={`block min-w-0 ${className}`}>
    <span className="mb-1 block text-xs font-semibold text-soft">{label}</span>
    <span className="relative block">
      <input className={box} aria-invalid={Boolean(error)} {...input} />
      {adornment}
    </span>
    {error && <span className="mt-1 block text-xs text-huila">{error}</span>}
  </label>
);

export const Select = ({
  label,
  ref,
  ...select
}: { label: string; ref?: Ref<HTMLSelectElement> } & SelectHTMLAttributes<HTMLSelectElement>) => (
  <label className="block">
    <span className="mb-1 block text-xs font-semibold text-soft">{label}</span>
    <select className={box} ref={ref} {...select} />
  </label>
);
