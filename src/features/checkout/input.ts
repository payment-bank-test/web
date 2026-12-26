import type { ChangeEvent, CompositionEvent } from 'react';
import type { z } from '../../shared/zod';
import type { Feedback } from '../../shared/Field';
import { brandOf, digits } from './card';

/* Lo que cada campo admite: se filtra al escribir, pegar o autocompletar. */
export const personName = (value: string) =>
  value
    .replace(/[^\p{L}\p{M} '’-]/gu, '')
    .replace(/ {2,}/g, ' ')
    .slice(0, 80);
export const cvcDigits = (value: string) => digits(value).slice(0, 3);
/** Un autocompletado con indicativo (+57) no debe cortar el número. */
export const mobile = (value: string) => {
  const number = digits(value);
  return (number.length > 10 && number.startsWith('57') ? number.slice(2) : number).slice(0, 10);
};
export const emailText = (value: string) => value.replace(/\s/g, '').slice(0, 120);
export const addressText = (value: string) =>
  value
    .replace(/[–—]/g, '-')
    .replace(/[^\p{L}\p{M}\d #.,°º/()&';:-]/gu, '')
    .slice(0, 120);

type Registered = { onChange: (event: ChangeEvent<HTMLInputElement>) => Promise<unknown> };

/** Aplica el filtro antes de que el formulario lea el valor. */
export const filtered = <T extends Registered>(field: T, clean: (value: string) => string) => {
  const apply = (event: ChangeEvent<HTMLInputElement>) => {
    // A mitad de una tilde o un teclado de composición no se toca el texto.
    if (!(event.nativeEvent as InputEvent).isComposing) {
      const value = clean(event.target.value);
      if (value !== event.target.value) event.target.value = value;
    }
    return field.onChange(event);
  };
  return {
    ...field,
    onChange: apply,
    onCompositionEnd: (event: CompositionEvent<HTMLInputElement>) =>
      void apply(event as unknown as ChangeEvent<HTMLInputElement>),
  };
};

const left = (count: number) => (count === 1 ? 'Falta 1 dígito.' : `Faltan ${count} dígitos.`);

/** Qué le falta a un valor a medio escribir; nada si ya está completo (bien o mal). */
export const missing = {
  card: (value: string) => {
    const number = digits(value);
    if (!brandOf(number)) return number.length < 4 ? 'Sigue escribiendo.' : undefined;
    return number.length < 16 ? left(16 - number.length) : undefined;
  },
  cvc: (value: string) => (value.length < 3 ? left(3 - value.length) : undefined),
  mobile: (value: string) =>
    value.startsWith('3') && value.length < 10 ? left(10 - value.length) : undefined,
  email: (value: string) => (/.@.+\..{2,}/.test(value) ? undefined : 'Como nombre@correo.com.'),
  atLeast: (min: number) => (value: string) =>
    value.trim().length < min ? `Al menos ${min} caracteres.` : undefined,
};

/**
 * Estado de un campo mientras se escribe: pista si está a medias, error si está mal o ya se
 * salió de él, y marca de correcto si cumple.
 */
export const feedback = (
  value: string,
  rule: z.ZodType,
  {
    visited,
    sent,
    pending,
  }: { visited?: boolean; sent: boolean; pending?: (value: string) => string | undefined },
): Feedback => {
  if (!value && !sent) return {};
  const result = rule.safeParse(value);
  if (result.success) return { ok: true };
  const hint = value && !visited && !sent ? pending?.(value) : undefined;
  return hint ? { hint } : { error: result.error.issues[0]!.message };
};
