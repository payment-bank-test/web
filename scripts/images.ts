/**
 * Genera las imágenes de la tienda desde las fotos del diseño.
 * Uso: node scripts/images.ts <carpeta con los originales>
 */
import { join } from 'node:path';
import sharp from 'sharp';

const source = process.argv[2];
if (!source) throw new Error('Falta la carpeta de originales.');

const pictures = [
  { name: 'bag', file: 'generated.webp', width: 240, height: 300 },
  { name: 'huila', file: 'generated-2.webp', width: 200, height: 200 },
  { name: 'sierra-nevada', file: 'generated-4.webp', width: 200, height: 200 },
  { name: 'tolima', file: 'generated-5.webp', width: 200, height: 200 },
  { name: 'cauca', file: 'generated-6.webp', width: 200, height: 200 },
  { name: 'narino', file: 'generated-7.webp', width: 200, height: 200 },
];

for (const { name, file, width, height } of pictures) {
  for (const [suffix, scale] of [
    ['', 2],
    ['-small', 1],
  ] as const) {
    const image = sharp(join(source, file)).resize(width * scale, height * scale, { fit: 'cover' });
    const target = `public/images/${name}${suffix}`;
    await image.clone().avif({ quality: 55 }).toFile(`${target}.avif`);
    await image.clone().webp({ quality: 75 }).toFile(`${target}.webp`);
  }
}
