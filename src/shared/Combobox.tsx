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
  const [active, setActive] = useState(0);
  const found = open ? filter(options, query) : [];
  const expanded = found.length > 0;

  const pick = (option: string) => {
    onChange(option);
    setOpen(false);
  };

  const keys = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') return setOpen(false);
    if (!expanded) return;
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step) {
      event.preventDefault();
      const next = (active + step + found.length) % found.length;
      setActive(next);
      document.getElementById(`${listId}-${next}`)?.scrollIntoView?.({ block: 'nearest' });
    } else if (event.key === 'Enter') {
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
      aria-activedescendant={expanded ? `${listId}-${active}` : undefined}
      onKeyDown={keys}
      onChange={(event) => {
        setQuery(event.target.value);
        setActive(0);
        setOpen(true);
        onChange(event.target.value);
      }}
      onFocus={(event) => {
        setQuery('');
        setActive(0);
        setOpen(true);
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
            className="mt-1 max-h-44 overflow-y-auto rounded-2xl border border-line bg-card py-1 shadow-lg shadow-ink/15"
          >
            {found.map((option, index) => (
              <li
                key={option}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === active}
                className="cursor-pointer px-4 py-2.5 text-sm aria-selected:bg-surface"
                // Antes de que el campo pierda el foco.
                onPointerDown={(event) => {
                  event.preventDefault();
                  pick(option);
                }}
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
