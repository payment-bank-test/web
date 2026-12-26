import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';

/** La hoja de estilos es pequeña: dentro de la página no retrasa el primer pintado. */
const inlineCss = (): Plugin => ({
  name: 'css-en-la-pagina',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler: (html, { bundle = {} }) =>
      html.replace(/<link rel="stylesheet"[^>]*href="\/([^"]+\.css)">/g, (tag, file) => {
        const asset = bundle[file];
        return asset?.type === 'asset' ? `<style>${asset.source}</style>` : tag;
      }),
  },
});

const defaults = {
  API_URL: 'http://localhost:3000/v1',
  PAYMENT_API_URL: '',
  PAYMENT_PUBLIC_KEY: '',
};

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [
      react(),
      tailwindcss(),
      inlineCss(),
      {
        // El catálogo se pide desde el HTML, sin esperar a que se descargue el código.
        name: 'precargar-catalogo',
        transformIndexHtml: () => [
          {
            tag: 'link',
            attrs: {
              rel: 'preload',
              as: 'fetch',
              href: `${env.API_URL || defaults.API_URL}/products`,
              crossorigin: 'anonymous',
            },
            injectTo: 'head',
          },
        ],
      },
    ],
    define: Object.fromEntries(
      Object.entries(defaults).map(([name, fallback]) => [
        `process.env.${name}`,
        JSON.stringify(env[name] || fallback),
      ]),
    ),
  };
});
