import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { useAppDispatch, useAppSelector } from '../../app/store';
import { Button } from '../../shared/Button';
import { Field } from '../../shared/Field';
import { z } from '../../shared/zod';
import { buyerEntered } from './checkoutSlice';
import {
  addressText,
  emailText,
  feedback,
  filtered,
  missing,
  mobile,
  personName,
  placeName,
} from './input';

const text = (min: number, max: number, message: string) =>
  z.string().trim().min(min, message).max(max, `Máximo ${max} caracteres.`);

/** Las mismas reglas que exige la API. */
const rules = {
  fullName: text(3, 80, 'Escribe tu nombre completo.'),
  email: z.string().trim().max(120).pipe(z.email('Correo no válido.')),
  phone: z.string().regex(/^3\d{9}$/, 'Celular de 10 dígitos que empiece por 3.'),
  addressLine: text(5, 120, 'Escribe la dirección.'),
  city: text(2, 60, 'Escribe la ciudad.'),
  region: text(2, 60, 'Escribe el departamento.'),
};
const schema = z.object(rules);

export const DeliveryForm = () => {
  const dispatch = useAppDispatch();
  const buyer = useAppSelector((state) => state.checkout.buyer);
  const {
    register,
    handleSubmit,
    control,
    formState: { touchedFields, submitCount },
  } = useForm({ resolver: zodResolver(schema), mode: 'onChange', defaultValues: buyer });
  const values = useWatch({ control });

  const field = (
    name: keyof typeof rules,
    clean: (value: string) => string,
    pending: (value: string) => string | undefined,
  ) => ({
    ...filtered(register(name), clean),
    status: feedback(values[name] ?? '', rules[name], {
      visited: touchedFields[name],
      sent: submitCount > 0,
      pending,
    }),
  });

  return (
    <form
      onSubmit={handleSubmit((data) => dispatch(buyerEntered(data)))}
      noValidate
      className="flex min-h-0 flex-1 flex-col"
    >
      <div className="flex-1 space-y-2.5 overflow-y-auto px-5 pb-3">
        <p className="text-xs font-bold text-huila uppercase">Paso 2 de 2</p>
        <Field
          label="Nombre completo"
          autoComplete="name"
          {...field('fullName', personName, missing.atLeast(3))}
        />
        <Field
          label="Correo"
          type="email"
          autoComplete="email"
          {...field('email', emailText, missing.email)}
        />
        <Field
          label="Celular"
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          {...field('phone', mobile, missing.mobile)}
        />
        <Field
          label="Dirección"
          autoComplete="street-address"
          {...field('addressLine', addressText, missing.atLeast(5))}
        />
        <div className="grid grid-cols-2 gap-3">
          <Field
            label="Ciudad"
            autoComplete="address-level2"
            {...field('city', placeName, missing.atLeast(2))}
          />
          <Field
            label="Departamento"
            autoComplete="address-level1"
            {...field('region', placeName, missing.atLeast(2))}
          />
        </div>
      </div>
      <div className="px-5 py-3">
        <Button type="submit">Ver resumen</Button>
      </div>
    </form>
  );
};
