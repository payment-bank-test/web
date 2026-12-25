import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useAppDispatch, useAppSelector } from '../../app/store';
import { Button } from '../../shared/Button';
import { Field } from '../../shared/Field';
import { z } from '../../shared/zod';
import { buyerEntered } from './checkoutSlice';

const text = (min: number, max: number, message: string) =>
  z.string().trim().min(min, message).max(max, `Máximo ${max} caracteres.`);

/** Las mismas reglas que exige la API. */
const schema = z.object({
  fullName: text(3, 80, 'Escribe tu nombre completo.'),
  email: z.string().trim().max(120).pipe(z.email('Correo no válido.')),
  phone: z
    .string()
    .transform((value) => value.replace(/\s/g, ''))
    .pipe(z.string().regex(/^3\d{9}$/, 'Celular de 10 dígitos que empiece por 3.')),
  addressLine: text(5, 120, 'Escribe la dirección.'),
  city: text(2, 60, 'Escribe la ciudad.'),
  region: text(2, 60, 'Escribe el departamento.'),
});

export const DeliveryForm = () => {
  const dispatch = useAppDispatch();
  const buyer = useAppSelector((state) => state.checkout.buyer);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(schema), defaultValues: buyer });

  const field = (name: keyof typeof schema.shape) => ({
    ...register(name),
    error: errors[name]?.message,
  });

  return (
    <form
      onSubmit={handleSubmit((values) => dispatch(buyerEntered(values)))}
      noValidate
      className="flex min-h-0 flex-1 flex-col"
    >
      <div className="flex-1 space-y-2.5 overflow-y-auto px-5 pb-3">
        <p className="text-xs font-bold text-huila uppercase">Paso 2 de 2</p>
        <Field label="Nombre completo" autoComplete="name" {...field('fullName')} />
        <Field label="Correo" type="email" autoComplete="email" {...field('email')} />
        <Field label="Celular" type="tel" autoComplete="tel-national" {...field('phone')} />
        <Field label="Dirección" autoComplete="street-address" {...field('addressLine')} />
        <div className="grid grid-cols-2 gap-3">
          <Field label="Ciudad" autoComplete="address-level2" {...field('city')} />
          <Field label="Departamento" autoComplete="address-level1" {...field('region')} />
        </div>
      </div>
      <div className="px-5 py-3">
        <Button type="submit">Ver resumen</Button>
      </div>
    </form>
  );
};
