import { MUNICIPALITIES } from './municipalities';
import { matches, search } from './places';

describe('departamentos y ciudades', () => {
  const departments = Object.keys(MUNICIPALITIES);

  it('trae los 33 departamentos y los 1122 municipios', () => {
    expect(departments).toHaveLength(33);
    expect(Object.values(MUNICIPALITIES).flat()).toHaveLength(1122);
  });

  it.each([
    ['antioquia', 'Antioquia'],
    ['  NARINO ', 'Nariño'],
    ['Distrito Capital de Bogotá', 'Bogotá, D.C.'],
    ['bogota', 'Bogotá, D.C.'],
    ['anti', undefined],
    ['', undefined],
  ])('reconoce «%s»', (text, expected) => expect(matches(departments, text)).toBe(expected));

  it('busca sin tildes ni mayúsculas', () => {
    expect(search(MUNICIPALITIES.Antioquia!, 'MEDELL')).toEqual(['Medellín']);
    expect(search(departments, '')).toHaveLength(33);
  });
});

it.each([
  ['Valle del Cauca', 'cali', 'Santiago de Cali'],
  ['Bolívar', 'Cartagena', 'Cartagena de Indias'],
  ['Norte de Santander', 'cúcuta', 'San José de Cúcuta'],
])('en %s reconoce el nombre corriente «%s»', (department, text, official) => {
  expect(matches(MUNICIPALITIES[department]!, text)).toBe(official);
});
