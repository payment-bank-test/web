/* Búsqueda de departamentos y ciudades sin tildes, mayúsculas ni signos. */
const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** Como escriben Bogotá los autocompletados del navegador. */
const BOGOTA = ['bogota', 'bogota dc', 'distrito capital', 'distrito capital de bogota'];

/** La opción que corresponde al texto completo, con su escritura oficial. */
export const matches = (options: string[], text: string) => {
  const wanted = plain(text);
  const alias = BOGOTA.includes(wanted) ? 'bogota d c' : wanted;
  return options.find((option) => plain(option) === alias);
};

/** Primero las que empiezan por lo escrito. */
export const search = (options: string[], text: string) => {
  const wanted = plain(text);
  const starts = (option: string) => Number(plain(option).startsWith(wanted));
  return options
    .filter((option) => plain(option).includes(wanted))
    .sort((a, b) => starts(b) - starts(a));
};
