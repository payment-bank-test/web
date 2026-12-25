import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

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
      {
        // La primera petición a la API no espera a que se descargue el código.
        name: 'preconectar-api',
        transformIndexHtml: () => [
          {
            tag: 'link',
            attrs: {
              rel: 'preconnect',
              href: new URL(env.API_URL || defaults.API_URL).origin,
              crossorigin: '',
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
