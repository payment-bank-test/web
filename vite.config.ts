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
    plugins: [react(), tailwindcss()],
    define: Object.fromEntries(
      Object.entries(defaults).map(([name, fallback]) => [
        `process.env.${name}`,
        JSON.stringify(env[name] || fallback),
      ]),
    ),
  };
});
