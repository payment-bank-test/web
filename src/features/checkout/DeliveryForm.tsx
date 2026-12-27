import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useRef } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useAppDispatch, useAppSelector } from '../../app/store';
import { Button } from '../../shared/Button';
import { Field } from '../../shared/Field';
import { z } from '../../shared/zod';
import { buyerEntered, draftChanged, type Buyer } from './checkoutSlice';
import { addressText, emailText, feedback, filtered, missing, mobile, personName } from './input';
import { PlaceFields, citiesOf, departmentOf } from './PlaceFields';
import { matches } from './places';

const text = (min: number, max: number, message: string) =>
  z.string().trim().min(min, message).max(max, `Máximo ${max} caracteres.`);

/** Las mismas reglas que exige la API. */
const rules = {
  fullName: text(3, 80, 'Escribe tu nombre completo.'),
  email: z.string().trim().max(120).pipe(z.email('Correo no válido.')),
  phone: z.string().regex(/^3\d{9}$/, 'Celular de 10 dígitos que empiece por 3.'),
  addressLine: text(5, 120, 'Escribe la dirección.'),
  city: z.string(),
  region: z.string(),
};
/** Ciudad y departamento salen de la lista y viajan con su nombre oficial. */
const schema = z.object(rules).transform((data, context) => {
  const region = departmentOf(data.region);
  const city = matches(citiesOf(data.region), data.city);
  if (!region) context.addIssue({ code: 'custom', path: ['region'], message: 'departamento' });
  if (!city) context.addIssue({ code: 'custom', path: ['city'], message: 'ciudad' });
  return { ...data, region: region!, city: city! };
});

/** Lo que hay escrito, sin vacíos y en orden fijo, para saber si la persona cambió algo. */
const written = (values: Partial<Buyer> = {}) =>
  JSON.stringify(
    Object.entries(values)
      .filter(([, value]) => value)
      .sort(),
  );

export const DeliveryForm = () => {
  const dispatch = useAppDispatch();
  const initial = useAppSelector((state) => state.checkout.draft ?? state.checkout.buyer);
  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { touchedFields, submitCount },
  } = useForm<Buyer, unknown, Buyer>({
    resolver: zodResolver(schema),
    mode: 'onChange',
    defaultValues: initial,
  });
  const values = useWatch({ control });
  const saved = useRef(written(initial));

  useEffect(() => {
    const now = written(values);
    if (now === saved.current) return;
    saved.current = now;
    dispatch(draftChanged(values));
  }, [values, dispatch]);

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
        <PlaceFields control={control} setValue={setValue} sent={submitCount > 0} />
      </div>
      <div className="px-5 py-3">
        <Button type="submit">Ver resumen</Button>
      </div>
    </form>
  );
};
