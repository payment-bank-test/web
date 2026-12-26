import { useId, useState, type InputHTMLAttributes, type KeyboardEvent, type Ref } from 'react';
import { Field, type Feedback } from './Field';

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> & {
  label: string;
  value: string;
  options: string[];
  filter: (options: string[], text: string) => string[];
  onChange: (value: string) => void;
  status?: Feedback;
  ref?: Ref<HTMLInputElement>;
};

/** Lista con buscador, según el patrón combobox de ARIA. */
export const Combobox = ({
  value,
  options,
  filter,
  onChange,
  onFocus,
  onBlur,
  ...field
}: Props) => {
  const listId = useId();
  const [open, setOpen] = useState(false);
  // Al entrar se ofrece todo; solo lo que se escribe filtra.
  const [query, setQuery] = useState('');
  // -1: nada señalado; Enter no cambia lo elegido.
  const [active, setActive] = useState(-1);
  const found = open ? filter(options, query) : [];
  const expanded = found.length > 0;

  const pick = (option: string) => {
    onChange(option);
    setOpen(false);
  };

  /** Abre ofreciendo todo. */
  const show = () => {
    setQuery('');
    setActive(-1);
    setOpen(true);
  };

  const keys = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') return setOpen(false);
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!expanded) {
      if (step) {
        event.preventDefault();
        show();
      }
      return;
    }
    if (step) {
      event.preventDefault();
      const from = active < 0 && step < 0 ? 0 : active;
      const next = (from + step + found.length) % found.length;
      setActive(next);
      document.getElementById(`${listId}-${next}`)?.scrollIntoView?.({ block: 'nearest' });
    } else if (event.key === 'Enter' && active >= 0) {
      event.preventDefault();
      pick(found[active]!);
    }
  };

  return (
    <Field
      {...field}
      value={value}
      style={{ scrollMarginTop: '1.75rem', paddingRight: '2.75rem' }}
      role="combobox"
      aria-expanded={expanded}
      aria-controls={listId}
      aria-autocomplete="list"
      aria-activedescendant={expanded && active >= 0 ? `${listId}-${active}` : undefined}
      onKeyDown={keys}
      onClick={() => {
        if (!open) show();
      }}
      onChange={(event) => {
        setQuery(event.target.value);
        setActive(0);
        // Un autocompletado rellena campos sin foco: su lista no se abre.
        setOpen(event.target === document.activeElement);
        onChange(event.target.value);
      }}
      onFocus={(event) => {
        show();
        // Con la lista ya pintada, el campo sube para que quepa debajo.
        const input = event.target;
        requestAnimationFrame(() => input.scrollIntoView?.({ block: 'start' }));
        onFocus?.(event);
      }}
      onBlur={(event) => {
        setOpen(false);
        onBlur?.(event);
      }}
      adornment={
        <>
          {/* Lupa: indica que aquí se busca y se elige. */}
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            className="pointer-events-none absolute top-3.5 right-4 size-4.5 text-soft"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <ul
            id={listId}
            role="listbox"
            aria-label="Opciones"
            hidden={!expanded}
            // Fuera del recorrido de Tab, y sin quitar el foco al usar la barra o elegir.
            tabIndex={-1}
            onMouseDown={(event) => event.preventDefault()}
            className="mt-1 max-h-44 overflow-y-auto rounded-2xl border border-line bg-card py-1 shadow-lg shadow-ink/15"
          >
            {found.map((option, index) => (
              <li
                key={option}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === active}
                className="cursor-pointer px-4 py-2.5 text-sm aria-selected:bg-surface"
                // Con clic y no al apoyar el dedo, que puede ser para desplazar.
                onClick={() => pick(option)}
              >
                {option}
              </li>
            ))}
          </ul>
        </>
      }
    />
  );
};
