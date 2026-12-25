import type { Product } from '../../shared/api';

const COLORS: Record<string, string> = {
  narino: 'var(--color-narino)',
  huila: 'var(--color-huila)',
  'sierra-nevada': 'var(--color-sierra)',
  cauca: 'var(--color-cauca)',
  tolima: 'var(--color-tolima)',
};

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Lo que la pantalla saca de un producto: origen, color, imagen y notas. */
export const originOf = (product: Product) => {
  const slug = product.image_url.replace(/^.*\/|\.\w+$/g, '');
  const [roast = '', notes = ''] = product.description.replace(/\.$/, '').split(', notas de ');
  return {
    slug,
    name: product.name.replace(/^Café (de la |del |de )/, '').replace(/ 340 g$/, ''),
    color: COLORS[slug] ?? 'var(--color-huila)',
    notes: [...notes.split(' y '), roast].filter(Boolean).map(capitalize),
  };
};
