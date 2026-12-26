/** API y pasarela falsas: registran lo que se les pide y cuentan los cobros. */
export const fakeApi = (options: { total?: number } = {}) => {
  const calls: { method: string; path: string; key: string | null; body?: unknown }[] = [];
  const charges = new Set<string>();
  const failures: Record<string, (number | 'network' | string)[]> = {};
  const held: Record<string, Promise<void>> = {};
  let soldOutFirst = false;
  let submitted = false;
  let status = 'PENDING';

  const amounts = {
    product_in_cents: 4200000,
    base_fee_in_cents: 300000,
    delivery_fee_in_cents: 800000,
    total_in_cents: options.total ?? 5300000,
  };
  let units = 8;
  const products = () =>
    [
      { id: 'p-1', name: 'Café del Huila 340 g', slug: 'huila', price: 4200000 },
      { id: 'p-2', name: 'Café de Nariño 340 g', slug: 'narino', price: 3800000 },
    ].map(({ id, name, slug, price }) => ({
      id,
      name,
      description: 'Tueste medio, notas de caramelo y frutos rojos.',
      image_url: `/images/${slug}.avif`,
      price_in_cents: price,
      available_units: soldOutFirst && id === 'p-1' ? 0 : units,
      checkout: { ...amounts, product_in_cents: price },
    }));
  const transaction = () => ({
    id: 'tx-1',
    number: 'TX-1',
    status,
    status_message: null,
    product_id: 'p-1',
    customer_id: 'c-1',
    delivery_id: 'd-1',
    amounts,
    currency: 'COP',
    payment_submitted: submitted,
  });
  const json = (data: unknown, code = 200) =>
    new Response(JSON.stringify(data), {
      status: code,
      headers: { 'content-type': 'application/json' },
    });

  const fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    const path = url.pathname.replace(/^\/v1/, '');
    const body = request.method === 'POST' ? await request.json() : undefined;
    calls.push({ method: request.method, path, key: request.headers.get('idempotency-key'), body });
    await held[path];

    const failure = failures[path]?.shift();
    if (failure === 'network') throw new TypeError('Failed to fetch');
    if (failure) return json({ code: failure }, typeof failure === 'number' ? failure : 409);

    if (path === '/deliveries/d-1')
      return json({ data: { status: 'ASSIGNED', city: 'Bogotá', region: 'Cundinamarca' } });
    if (path === '/products') return json({ data: products() });
    if (path === '/tokens/cards') return json({ data: { id: 'tok_test_123' } }, 201);
    if (path.startsWith('/merchants/'))
      return json({
        data: {
          presigned_acceptance: { acceptance_token: 'acc', permalink: 'https://docs.test/a' },
          presigned_personal_data_auth: {
            acceptance_token: 'data',
            permalink: 'https://docs.test/b',
          },
        },
      });
    if (path === '/transactions')
      return json({ data: { transaction: transaction(), access_token: 'key-1' } }, 201);
    if (path === '/transactions/tx-1/payment') {
      if (!submitted) charges.add(request.headers.get('idempotency-key')!);
      submitted = true;
      return json({ data: transaction() }, 202);
    }
    if (path === '/transactions/tx-1') return json({ data: transaction() });
    return json({ code: 'NOT_FOUND' }, 404);
  });

  globalThis.fetch = fetch;
  return {
    calls,
    charges,
    fail: (path: string, ...times: (number | 'network' | string)[]) => (failures[path] = times),
    settle: (next: string) => (status = next),
    stock: (next: number) => (units = next),
    sellOutFirst: () => (soldOutFirst = true),
    /** Retiene las respuestas de una ruta hasta llamar a lo que devuelve. */
    hold: (path: string) => {
      let release = () => {};
      held[path] = new Promise((resolve) => (release = resolve));
      return () => {
        delete held[path];
        release();
      };
    },
    posts: (path: string) => calls.filter((c) => c.method === 'POST' && c.path === path),
  };
};

export const buyer = {
  fullName: 'Ana Torres',
  email: 'ana@example.com',
  phone: '3001234567',
  addressLine: 'Calle 45 # 12-30',
  city: 'Bogotá',
  region: 'Cundinamarca',
};
export const card = { brand: 'VISA' as const, last4: '4242', installments: 1 };
