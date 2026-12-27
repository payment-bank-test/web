import { useEffect, useRef } from 'react';
import { useController, useWatch, type Control, type UseFormSetValue } from 'react-hook-form';
import { Combobox } from '../../shared/Combobox';
import type { Feedback } from '../../shared/Field';
import type { Buyer } from './checkoutSlice';
import { MUNICIPALITIES } from './municipalities';
import { isBogota, matches, search } from './places';

const DEPARTMENTS = Object.keys(MUNICIPALITIES);
export const citiesOf = (region: string) => {
  const department = matches(DEPARTMENTS, region);
  return department ? MUNICIPALITIES[department]! : [];
};
export const departmentOf = (region: string) => matches(DEPARTMENTS, region);

const status = (value: string, found: boolean, sent: boolean, touched: boolean, error: string) =>
  found ? { ok: true } : sent || (touched && value) ? { error } : ({} as Feedback);

/** Departamento y, dentro de él, ciudad: hay 67 nombres de municipio repetidos. */
export const PlaceFields = ({
  control,
  setValue,
  sent,
}: {
  control: Control<Buyer, unknown, Buyer>;
  setValue: UseFormSetValue<Buyer>;
  sent: boolean;
}) => {
  const {
    field: { ref: regionRef, ...region },
    fieldState: regionState,
  } = useController({ control, name: 'region' });
  const {
    field: { ref: cityRef, ...city },
    fieldState: cityState,
  } = useController({ control, name: 'city' });
  const regionValue = useWatch({ control, name: 'region' }) ?? '';
  const cityValue = useWatch({ control, name: 'city' }) ?? '';
  const department = departmentOf(regionValue);
  const cities = citiesOf(regionValue);
  // Un departamento a medio escribir cuenta como otro: la ciudad que hubiera no vale para el que se elija.
  const chosen = useRef(department || regionValue || undefined);

  useEffect(() => {
    if (!department || department === chosen.current) return;
    // Al cambiar de departamento se borra la ciudad; si es la primera vez, se conserva.
    if (chosen.current) setValue('city', '');
    chosen.current = department;
    const only = MUNICIPALITIES[department]!;
    if (only.length === 1) setValue('city', only[0]!, { shouldValidate: sent });
  }, [department, sent, setValue]);

  /** Al salir, deja la escritura oficial de lo escrito. */
  const settle = (field: typeof city | typeof region, options: string[]) => () => {
    const official = matches(options, field.value ?? '');
    if (official) field.onChange(official);
    field.onBlur();
  };

  return (
    <>
      <Combobox
        label="Departamento"
        name="region"
        ref={regionRef}
        autoComplete="address-level1"
        placeholder="Escribe para buscar"
        value={regionValue}
        options={DEPARTMENTS}
        filter={search}
        onChange={region.onChange}
        onBlur={settle(region, DEPARTMENTS)}
        status={status(
          regionValue,
          Boolean(department),
          sent,
          regionState.isTouched,
          'Elige un departamento de la lista.',
        )}
      />
      <Combobox
        label="Ciudad o municipio"
        name="city"
        ref={cityRef}
        autoComplete="address-level2"
        placeholder={department ? 'Escribe para buscar' : 'Elige primero el departamento'}
        value={cityValue}
        options={cities}
        filter={search}
        onChange={city.onChange}
        onBlur={settle(city, cities)}
        status={status(
          cityValue,
          Boolean(matches(cities, cityValue)),
          sent,
          cityState.isTouched,
          department === 'Cundinamarca' && isBogota(cityValue)
            ? 'Para Bogotá, elige el departamento Bogotá, D.C.'
            : 'Elige una ciudad de la lista.',
        )}
      />
    </>
  );
};
