import { expect, test, type Page, type Route } from '@playwright/test';

const amounts = {
  product_in_cents: 4200000,
  base_fee_in_cents: 300000,
  delivery_fee_in_cents: 800000,
  total_in_cents: 5300000,
};
const products = ['Huila', 'Nariño'].map((name, index) => ({
  id: `p-${index}`,
  name: `Café de ${name} 340 g`,
  description: 'Tueste medio, notas de panela y cítricos.',
  image_url: `/images/${index ? 'narino' : 'huila'}.avif`,
  price_in_cents: 4200000,
  available_units: 8,
  checkout: amounts,
}));

const reply = (route: Route, data: unknown) =>
  route.fulfill({
    json: { data },
    headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' },
  });

/** API y pasarela falsas; devuelve cuántas veces se pidió cobrar. */
const fake = async (page: Page, status: 'APPROVED' | 'DECLINED') => {
  const sent = { payments: 0 };
  const transaction = {
    id: 't',
    number: 'TX-7K4P9Q2M',
    status,
    delivery_id: 'd',
    amounts,
    payment_submitted: true,
  };
  await page.route('http://api.test/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/products')) return reply(route, products);
    if (path.includes('/deliveries/'))
      return reply(route, { city: 'Bogotá', region: 'Cundinamarca' });
    if (path.endsWith('/transactions')) return reply(route, { transaction, access_token: 'clave' });
    if (path.endsWith('/payment') && route.request().method() === 'POST') sent.payments += 1;
    return reply(route, transaction);
  });
  await page.route('http://pay.test/**', (route) => {
    const document = { acceptance_token: 'a', permalink: 'https://documentos.test' };
    return reply(
      route,
      route.request().url().includes('tokens')
        ? { id: 'tok' }
        : { presigned_acceptance: document, presigned_personal_data_auth: document },
    );
  });
  return sent;
};

const fitsWidth = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    page.viewportSize()!.width,
  );

const card = async (page: Page) => {
  await page.getByLabel(/número de tarjeta/i).fill('4242424242424242');
  await page.getByLabel('Mes').selectOption('12');
  await page.getByLabel('Año').selectOption('34');
  await page.getByLabel('CVC').fill('123');
  await page.getByLabel(/nombre en la tarjeta/i).fill('ANA TORRES');
  await page.getByRole('button', { name: /continuar/i }).click();
};

const delivery = async (page: Page) => {
  await page.getByLabel(/nombre completo/i).fill('Ana Torres');
  await page.getByLabel('Correo').fill('ana@example.com');
  await page.getByLabel('Celular').fill('3001234567');
  await page.getByLabel('Dirección').fill('Calle 45 # 12-30');
  const pick = async (field: string, typed: string, option: string) => {
    await page.getByRole('combobox', { name: field }).fill(typed);
    await page.getByRole('option', { name: option, exact: true }).click();
  };
  await pick('Departamento', 'antio', 'Antioquia');
  await pick('Ciudad', 'medell', 'Medellín');
  await page.getByRole('button', { name: /ver resumen/i }).click();
};

const pay = async (page: Page) => {
  // `all()` no espera: sin esto, con la carga lenta no se marcaría ninguna.
  await expect(page.getByRole('checkbox')).toHaveCount(2);
  for (const box of await page.getByRole('checkbox').all()) await box.check();
  await page.getByRole('button', { name: /^pagar/i }).click();
};

const toSummary = async (page: Page) => {
  await page.goto('/');
  await page.getByRole('button', { name: /pagar con tarjeta/i }).click();
  await card(page);
  await delivery(page);
  await expect(page.getByRole('heading', { name: /tu pedido/i })).toBeVisible();
};

test('compra aprobada, recargando en el resumen y en el resultado', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const sent = await fake(page, 'APPROVED');
  await toSummary(page);
  await fitsWidth(page);

  await page.reload();
  await card(page);
  await expect(page.getByRole('checkbox')).toHaveCount(2);
  await pay(page);
  await expect(page.getByRole('heading', { name: /pago aprobado/i })).toBeVisible();
  await page.reload();
  await expect(page.getByText('TX-7K4P9Q2M')).toBeVisible();
  await fitsWidth(page);

  expect(sent.payments).toBe(1);
  await page.getByRole('button', { name: /volver a la tienda/i }).click();
  await expect(page.getByRole('button', { name: /pagar con tarjeta/i })).toBeVisible();
  expect(errors).toEqual([]);
});

test('compra rechazada con opción de reintentar', async ({ page }) => {
  await fake(page, 'DECLINED');
  await toSummary(page);
  await pay(page);

  await expect(page.getByRole('heading', { name: /pago rechazado/i })).toBeVisible();
  await page.getByRole('button', { name: /otra tarjeta/i }).click();
  await expect(page.getByRole('dialog', { name: /tu tarjeta/i })).toBeVisible();
});

test('se puede comprar solo con el teclado', async ({ page, browserName }) => {
  // Safari no recorre botones con Tab salvo que se active en sus ajustes.
  test.skip(browserName === 'webkit');
  await fake(page, 'APPROVED');
  await page.goto('/');
  const buy = page.getByRole('button', { name: /pagar con tarjeta/i });
  await buy.focus();
  await page.keyboard.press('Enter');

  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(buy).toBeVisible();
});

test('el panel sube desde abajo en móvil y se va antes de desmontarse', async ({ page }) => {
  await fake(page, 'APPROVED');
  await page.goto('/');
  await page.getByRole('button', { name: /pagar con tarjeta/i }).click();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const dialog = page.getByRole('dialog');
  const mobile = page.viewportSize()!.width < 1024;
  await expect(dialog).toHaveCSS('animation-name', mobile ? 'sheet-in' : 'pop-in');

  await page.getByRole('button', { name: 'Cerrar' }).click();

  await expect(dialog).toHaveCSS('animation-name', mobile ? 'sheet-out' : 'pop-out');
  await expect(dialog).toBeHidden();
});

test('las listas se recorren con el teclado sin cambiar lo elegido', async ({
  page,
  browserName,
}) => {
  test.skip(browserName === 'webkit', 'WebKit no recorre los controles con Tab');
  await fake(page, 'APPROVED');
  await page.goto('/');
  await page.getByRole('button', { name: /pagar con tarjeta/i }).click();
  await card(page);
  const department = page.getByRole('combobox', { name: 'Departamento' });
  const city = page.getByRole('combobox', { name: 'Ciudad o municipio' });
  await department.fill('antio');
  await page.keyboard.press('Enter');

  await page.keyboard.press('Tab');
  await expect(city).toBeFocused();
  await city.fill('medell');
  await page.getByRole('option', { name: 'Medellín' }).click();
  await city.blur();
  await city.focus();
  await page.keyboard.press('Enter');

  await expect(city).toHaveValue('Medellín');
});

test.describe('con el dedo', () => {
  test.use({ hasTouch: true });

  test('arrastrar la lista la desplaza sin elegir', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'El gesto táctil se simula por el protocolo de Chromium');
    await fake(page, 'APPROVED');
    await page.goto('/');
    await page.getByRole('button', { name: /pagar con tarjeta/i }).click();
    await card(page);
    const department = page.getByRole('combobox', { name: 'Departamento' });
    await department.tap();
    const list = page.getByRole('listbox', { name: 'Opciones' });
    await expect(list).toBeInViewport();
    // El campo sube al abrirse la lista: se mide cuando ya está quieta.
    await page.waitForTimeout(500);
    const box = (await list.boundingBox())!;

    const cdp = await page.context().newCDPSession(page);
    const x = box.x + box.width / 2;
    const finger = (type: 'touchStart' | 'touchMove' | 'touchEnd', y?: number) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: y ? [{ x, y }] : [] });
    await finger('touchStart', box.y + 140);
    for (let y = box.y + 130; y >= box.y + 30; y -= 10) await finger('touchMove', y);
    await finger('touchEnd');

    await expect(department).toHaveValue('');
    await expect.poll(() => list.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
    // La lista sigue por inercia: un toque en ese momento solo la frena.
    let last = -1;
    await expect
      .poll(async () => {
        const top = await list.evaluate((element) => element.scrollTop);
        const still = top === last;
        last = top;
        return still;
      })
      .toBe(true);
    await page.getByRole('option', { name: 'Caldas' }).tap();
    await expect(department).toHaveValue('Caldas');
  });
});

test('el catálogo se pide una sola vez al abrir', async ({ page }) => {
  await fake(page, 'APPROVED');
  const requests: string[] = [];
  page.on('request', (request) => {
    if (request.url().endsWith('/products')) requests.push(request.method());
  });

  await page.goto('/');
  await expect(page.getByRole('button', { name: /pagar con tarjeta/i })).toBeVisible();

  expect(requests).toEqual(['GET']);
});

test('lo escrito en la entrega sobrevive a una recarga y el foco vuelve al cerrar', async ({
  page,
}) => {
  await fake(page, 'APPROVED');
  await page.goto('/');
  await page.getByRole('button', { name: /pagar con tarjeta/i }).click();
  await card(page);
  await page.getByLabel(/nombre completo/i).fill('Ana Torres');

  await page.reload();

  await expect(page.getByLabel(/nombre completo/i)).toHaveValue('Ana Torres');
  await page.getByRole('button', { name: 'Cerrar' }).click();
  await expect(page.getByRole('button', { name: /pagar con tarjeta/i })).toBeFocused();
});

test('en el móvil el total se ve antes de pagar', async ({ page }) => {
  test.skip(page.viewportSize()!.width >= 1024, 'en escritorio ya está el desglose');
  await fake(page, 'APPROVED');
  await page.goto('/');

  await expect(page.getByText(/total con tarifa y envío/i)).toBeVisible();
  await fitsWidth(page);
});
