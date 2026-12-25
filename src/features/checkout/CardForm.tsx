import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useAppDispatch, useAppSelector } from '../../app/store';
import { Button } from '../../shared/Button';
import { Field, Select } from '../../shared/Field';
import { z } from '../../shared/zod';
import { brandOf, digits, expiryOf, expiryOk, groupDigits, luhnOk } from './card';
import { cardEntered } from './checkoutSlice';
import { tokenizeCard } from './gateway';

const schema = z.object({
  number: z
    .string()
    .refine((value) => brandOf(value), 'Aceptamos Visa y Mastercard.')
    .refine(
      (value) => digits(value).length >= 13 && luhnOk(value),
      'Revisa el número de la tarjeta.',
    ),
  expiry: z.string().refine((value) => expiryOk(value), 'Fecha no válida o vencida.'),
  cvc: z.string().regex(/^\d{3}$/, 'Son 3 dígitos.'),
  holder: z.string().trim().min(5, 'Escribe el nombre como aparece en la tarjeta.').max(80),
  installments: z.string(),
});

/** Número y CVC viven solo en este formulario: se cambian por un token y se descartan. */
export const CardForm = () => {
  const dispatch = useAppDispatch();
  const notice = useAppSelector((state) => state.checkout.notice);
  const [failed, setFailed] = useState(false);
  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { number: '', expiry: '', cvc: '', holder: '', installments: '1' },
  });
  const brand = brandOf(useWatch({ control, name: 'number' }));

  const send = handleSubmit(async (values) => {
    setFailed(false);
    const number = digits(values.number);
    const { month, year } = expiryOf(values.expiry)!;
    try {
      const token = await tokenizeCard({
        number,
        cvc: values.cvc,
        exp_month: month,
        exp_year: year,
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
          error={errors.number?.message}
          adornment={
            brand && (
              <span className="absolute top-1/2 right-4 -translate-y-1/2 text-sm font-bold text-narino italic">
                {brand === 'VISA' ? 'VISA' : 'Mastercard'}
              </span>
            )
          }
          {...register('number', {
            onChange: (event) => setValue('number', groupDigits(event.target.value)),
          })}
        />
        <div className="grid grid-cols-2 gap-3">
          <Field
            label="Vence (MM/AA)"
            autoComplete="cc-exp"
            placeholder="MM/AA"
            maxLength={7}
            error={errors.expiry?.message}
            {...register('expiry')}
          />
          <Field
            label="CVC"
            type="password"
            inputMode="numeric"
            autoComplete="cc-csc"
            maxLength={3}
            error={errors.cvc?.message}
            {...register('cvc')}
          />
        </div>
        <Field
          label="Nombre en la tarjeta"
          autoComplete="cc-name"
          error={errors.holder?.message}
          {...register('holder')}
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
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Validando…' : 'Continuar con la entrega'}
        </Button>
      </div>
    </form>
  );
};
