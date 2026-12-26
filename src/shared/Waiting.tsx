import { useEffect, useState, type ReactNode } from 'react';

export const Spinner = ({ className = 'size-4' }: { className?: string }) => (
  <span
    aria-hidden="true"
    className={`inline-block shrink-0 animate-spin rounded-full border-2 border-current border-r-transparent ${className}`}
  />
);

/** Aparece a los 10 segundos: la espera ya necesita explicación. */
export const LateNote = ({ children }: { children: ReactNode }) => {
  const [late, setLate] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLate(true), 10_000);
    return () => clearTimeout(timer);
  }, []);
  return late ? (
    <p className="mt-3 max-w-xs animate-fade-in text-xs text-soft">{children}</p>
  ) : null;
};

const STAGES = [
  'Preparando tu pedido',
  'Enviando el pago',
  'Esperando al banco',
  'Preparando la entrega',
];

/** Etapas del pago; la actual sale de una petición en curso o de una respuesta. */
export const Stages = ({ current }: { current: 0 | 1 | 2 }) => (
  <ol
    aria-label="Avance del pago"
    className="mt-4 w-full space-y-1 rounded-3xl bg-card p-4 text-left text-sm shadow-lg shadow-ink/5"
  >
    {STAGES.map((stage, index) => (
      <li
        key={stage}
        aria-current={index === current ? 'step' : undefined}
        className={`flex min-h-8 items-center gap-3 ${index === current ? 'font-bold' : 'text-soft'}`}
      >
        <span className="flex size-5 shrink-0 items-center justify-center">
          {index < current ? (
            <span className="text-sierra">✓</span>
          ) : index === current ? (
            <Spinner className="size-4 text-huila" />
          ) : (
            <span className="size-2 rounded-full bg-line" />
          )}
        </span>
        {stage}
      </li>
    ))}
  </ol>
);

/** Taza de Ramal que se llena de vapor mientras se espera. */
export const Cup = ({ className = '' }: { className?: string }) => (
  <svg viewBox="0 0 120 120" fill="none" aria-hidden="true" className={className}>
    <g stroke="var(--color-soft)" strokeWidth="4" strokeLinecap="round">
      {[42, 58, 74].map((x, index) => (
        <path
          key={x}
          d={`M${x} 46c-7-8 7-12 0-22`}
          className="animate-steam"
          style={{ animationDelay: `${index * 0.35}s` }}
        />
      ))}
    </g>
    <path d="M28 56h60v24a24 24 0 0 1-24 24H52a24 24 0 0 1-24-24z" fill="var(--color-huila)" />
    <path d="M88 64h4a12 12 0 0 1 0 24h-7" stroke="var(--color-huila)" strokeWidth="7" />
    <path d="M34 62h48" stroke="var(--color-card)" strokeWidth="4" strokeLinecap="round" />
    <path d="M18 112h80" stroke="var(--color-ink)" strokeWidth="5" strokeLinecap="round" />
  </svg>
);
