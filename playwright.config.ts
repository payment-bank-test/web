import { defineConfig, devices } from '@playwright/test';

const sizes = { movil: { width: 375, height: 667 }, escritorio: { width: 1440, height: 900 } };
const engines = {
  chromium: 'Desktop Chrome',
  firefox: 'Desktop Firefox',
  webkit: 'Desktop Safari',
};

/** Se prueba lo compilado, con API y pasarela falsas (ver `e2e/purchase.spec.ts`). */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'retain-on-failure',
    // Sin movimiento las pruebas no dependen de la carga de la máquina.
    contextOptions: { reducedMotion: 'reduce' },
  },
  projects: Object.entries(engines).flatMap(([engine, device]) =>
    Object.entries(sizes).map(([size, viewport]) => ({
      name: `${engine}-${size}`,
      use: { ...devices[device], viewport },
    })),
  ),
  webServer: {
    command: 'pnpm build && pnpm preview --port 4173 --strictPort',
    url: 'http://localhost:4173',
    env: {
      API_URL: 'http://api.test/v1',
      PAYMENT_API_URL: 'http://pay.test/v1',
      PAYMENT_PUBLIC_KEY: 'pub_test',
    },
    reuseExistingServer: false,
  },
});
