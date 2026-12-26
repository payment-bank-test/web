/* Búsqueda de departamentos y ciudades sin tildes, mayúsculas ni signos. */
const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** Como escriben Bogotá los autocompletados del navegador. */
const BOGOTA = 'bogota d c';
/** Nombres corrientes de ciudades cuyo nombre oficial es otro. */
const ALIASES: Record<string, string> = {
  bogota: BOGOTA,
  'bogota dc': BOGOTA,
  'distrito capital': BOGOTA,
  'distrito capital de bogota': BOGOTA,
  cali: 'santiago de cali',
  cartagena: 'cartagena de indias',
  cucuta: 'san jose de cucuta',
};

export const isBogota = (text: string) => (ALIASES[plain(text)] ?? plain(text)) === BOGOTA;

/** La opción que corresponde al texto completo, con su escritura oficial. */
export const matches = (options: string[], text: string) => {
  const wanted = plain(text);
  const exact = (name?: string) => options.find((option) => plain(option) === name);
  return exact(wanted) ?? exact(ALIASES[wanted]);
};

/** Primero las que empiezan por lo escrito. */
export const search = (options: string[], text: string) => {
  const wanted = plain(text);
  const starts = (option: string) => Number(plain(option).startsWith(wanted));
  return options
    .filter((option) => plain(option).includes(wanted))
    .sort((a, b) => starts(b) - starts(a));
};
