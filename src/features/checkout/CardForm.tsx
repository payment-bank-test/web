import { zodResolver } from '@hookform/resolvers/zod';
import { useId, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useAppDispatch, useAppSelector } from '../../app/store';
import { Button } from '../../shared/Button';
import { Field, Message, Select } from '../../shared/Field';
import { z } from '../../shared/zod';
import { brandOf, digits, expiryOk, groupDigits, luhnOk } from './card';
import { BrandLogo } from './BrandLogo';
import { cardEntered } from './checkoutSlice';
import { tokenizeCard } from './gateway';
import { cvcDigits, feedback, filtered, missing, personName } from './input';

const rules = {
  number: z
    .string()
    .refine((value) => brandOf(value), 'Aceptamos Visa y Mastercard.')
    .refine(
      (value) => digits(value).length >= 13 && luhnOk(value),
      'Revisa el número de la tarjeta.',
    ),
  cvc: z.string().regex(/^\d{3}$/, 'Son 3 dígitos.'),
  holder: z.string().trim().min(5, 'Escribe el nombre como aparece en la tarjeta.').max(80),
};

const NO_DATE = 'Elige mes y año.';
const schema = z
  .object({
    ...rules,
    expMonth: z.string().min(1, NO_DATE),
    expYear: z.string().min(1, NO_DATE),
    installments: z.string(),
  })
  .refine((card) => expiryOk(`${card.expMonth}/${card.expYear}`), {
    path: ['expMonth'],
    message: 'Esa tarjeta ya venció.',
  });

const MONTHS = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'));
const YEARS = Array.from({ length: 16 }, (_, i) => new Date().getFullYear() + i);

/** Número y CVC viven solo en este formulario: se cambian por un token y se descartan. */
export const CardForm = () => {
  const dispatch = useAppDispatch();
  const notice = useAppSelector((state) => state.checkout.notice);
  const [failed, setFailed] = useState(false);
  const {
    register,
    handleSubmit,
    control,
    formState: { touchedFields, submitCount, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    mode: 'onChange',
    defaultValues: {
      number: '',
      expMonth: '',
      expYear: '',
      cvc: '',
      holder: '',
      installments: '1',
    },
  });
  const values = useWatch({ control });
  const brand = brandOf(values.number ?? '');
  const sent = submitCount > 0;
  const status = (name: keyof typeof rules, pending?: (value: string) => string | undefined) =>
    feedback(values[name] ?? '', rules[name], { visited: touchedFields[name], sent, pending });
  const { expMonth, expYear } = values;
  const expiry =
    expMonth && expYear
      ? expiryOk(`${expMonth}/${expYear}`)
        ? {}
        : { error: 'Esa tarjeta ya venció.' }
      : sent
        ? { error: NO_DATE }
        : {};

  const dateId = useId();
  const dateError = {
    'aria-invalid': Boolean(expiry.error),
    'aria-describedby': expiry.error ? dateId : undefined,
  };

  const send = handleSubmit(async (values) => {
    setFailed(false);
    const number = digits(values.number);
    try {
      const token = await tokenizeCard({
        number,
        cvc: values.cvc,
        exp_month: values.expMonth,
        exp_year: values.expYear,
        card_holder: values.holder,
      });
      const entered = cardEntered({
        token,
        card: {
          brand: brandOf(number)!,
          last4: number.slice(-4),
          installments: Number(values.installments),
        },
      });
      // Cerrado mientras se validaba: no se reabre.
      dispatch((send, getState) => {
        if (getState().checkout.step === 'card') send(entered);
      });
    } catch {
      setFailed(true);
    }
  });

  return (
    <form onSubmit={send} noValidate className="flex min-h-0 flex-1 flex-col">
      <div className="flex-1 space-y-2.5 overflow-y-auto px-5 pb-3">
        <p className="text-xs font-bold text-huila uppercase">Paso 1 de 2</p>
        {notice === 'card-again' && (
          <p role="status" className="rounded-2xl bg-surface px-4 py-2 text-sm">
            Vuelve a escribir tu tarjeta. No se ha repetido ningún cobro.
          </p>
        )}
        <Field
          label="Número de tarjeta"
          inputMode="numeric"
          autoComplete="cc-number"
          status={status('number', missing.card)}
          adornment={
            brand && (
              <span className="absolute top-1/2 right-4 flex -translate-y-1/2">
                <BrandLogo brand={brand} />
              </span>
            )
          }
          {...filtered(register('number'), groupDigits)}
        />
        <div>
          <div className="grid grid-cols-3 gap-3">
            <Select
              label="Mes"
              {...dateError}
              autoComplete="cc-exp-month"
              {...register('expMonth')}
            >
              <option value="" disabled hidden>
                MM
              </option>
              {MONTHS.map((month) => (
                <option key={month} value={month}>
                  {month}
                </option>
              ))}
            </Select>
            <Select label="Año" {...dateError} autoComplete="cc-exp-year" {...register('expYear')}>
              <option value="" disabled hidden>
                AAAA
              </option>
              {YEARS.map((year) => (
                <option key={year} value={String(year % 100)}>
                  {year}
                </option>
              ))}
            </Select>
            <Field
              label="CVC"
              type="password"
              inputMode="numeric"
              autoComplete="cc-csc"
              status={status('cvc', missing.cvc)}
              {...filtered(register('cvc'), cvcDigits)}
            />
          </div>
          <Message id={dateId} {...expiry} />
        </div>
        <Field
          label="Nombre en la tarjeta"
          autoComplete="cc-name"
          status={status('holder', missing.atLeast(5))}
          {...filtered(register('holder'), personName)}
        />
        <Select label="Cuotas" {...register('installments')}>
          {[1, 2, 3, 6, 12].map((n) => (
            <option key={n} value={n}>
              {n === 1 ? '1 cuota' : `${n} cuotas`}
            </option>
          ))}
        </Select>
        <p className="text-xs text-soft">
          El número y el CVC van directo a la pasarela de pago. Ramal no los guarda.
        </p>
        {failed && (
          <p role="alert" className="text-sm text-huila">
            No pudimos validar la tarjeta. Revisa los datos e inténtalo de nuevo.
          </p>
        )}
      </div>
      <div className="px-5 py-3">
        <Button type="submit" disabled={isSubmitting} loading={isSubmitting}>
          {isSubmitting ? 'Validando…' : 'Continuar con la entrega'}
        </Button>
      </div>
    </form>
  );
};
