import {
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type Ref,
  type SelectHTMLAttributes,
} from 'react';

const box =
  'h-11.5 w-full rounded-2xl border border-soft/60 bg-bone px-4 text-base outline-offset-2 transition-colors hover:border-ink aria-invalid:border-huila';

export type Feedback = { error?: string; hint?: string; ok?: boolean };

export const Message = ({ id, error, hint }: { id?: string } & Feedback) =>
  error || hint ? (
    <p id={id} className={`mt-1 text-xs ${error ? 'text-huila' : 'text-soft'}`}>
      {error ?? hint}
    </p>
  ) : null;

type Props = {
  label: string;
  status?: Feedback;
  ref?: Ref<HTMLInputElement>;
  adornment?: ReactNode;
};

export const Field = ({
  label,
  status = {},
  adornment,
  className = '',
  ...input
}: Props & InputHTMLAttributes<HTMLInputElement>) => {
  const id = useId();
  return (
    <div className={`min-w-0 ${className}`}>
      <div className="mb-1 flex justify-between text-xs font-semibold text-soft">
        <label htmlFor={id}>{label}</label>
        {status.ok && (
          <span className="text-sierra" aria-hidden="true">
            ✓
          </span>
        )}
      </div>
      <div className="relative">
        <input
          id={id}
          className={box}
          aria-invalid={Boolean(status.error)}
          aria-describedby={status.error || status.hint ? `${id}-nota` : undefined}
          {...input}
        />
        {adornment}
      </div>
      <Message id={`${id}-nota`} {...status} />
    </div>
  );
};

export const Select = ({
  label,
  ref,
  ...select
}: { label: string; ref?: Ref<HTMLSelectElement> } & SelectHTMLAttributes<HTMLSelectElement>) => (
  <label className="block min-w-0">
    <span className="mb-1 block text-xs font-semibold text-soft">{label}</span>
    <select className={box} ref={ref} {...select} />
  </label>
);
