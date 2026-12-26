/**
 * Regenera la lista de departamentos y municipios (DIVIPOLA del DANE, datos abiertos).
 * Uso: node scripts/municipalities.ts
 */
import { writeFile } from 'node:fs/promises';

const source = 'https://www.datos.gov.co/resource/gdxc-w37w.json?$limit=2000';
const response = await fetch(source);
if (!response.ok) throw new Error(`datos.gov.co respondió ${response.status}`);
const rows = (await response.json()) as { dpto: string; nom_mpio: string }[];

/** `EL CARMEN DE BOLÍVAR` → `El Carmen de Bolívar`. */
const titleCase = (name: string) =>
  name
    .toLocaleLowerCase('es')
    .split(' ')
    .map((word, index, words) => {
      if (word === 'd.c.') return 'D.C.';
      const minor =
        index > 0 &&
        (['de', 'del', 'y'].includes(word) ||
          (['la', 'las', 'los'].includes(word) && words[index - 1] === 'de'));
      return minor ? word : word.replace(/\p{L}/u, (letter) => letter.toLocaleUpperCase('es'));
    })
    .join(' ');

const byName = (a: string, b: string) => a.localeCompare(b, 'es');
const departments: Record<string, string[]> = {};
for (const row of rows) (departments[titleCase(row.dpto)] ??= []).push(titleCase(row.nom_mpio));
const sorted = Object.fromEntries(
  Object.keys(departments)
    .sort(byName)
    .map((name) => [name, departments[name]!.sort(byName)]),
);

await writeFile(
  'src/features/checkout/municipalities.ts',
  `// Generado por scripts/municipalities.ts desde el DIVIPOLA del DANE (datos.gov.co). No editar.
export const MUNICIPALITIES: Record<string, string[]> = ${JSON.stringify(sorted)};
`,
);
console.log(Object.keys(sorted).length, 'departamentos,', rows.length, 'municipios');
