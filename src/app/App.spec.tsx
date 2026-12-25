import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { STORAGE_KEY } from '../features/checkout/persistence';
import { fakeApi } from '../test/fakeApi';
import { App } from './App';
import { createStore } from './store';

const open = () => {
  const store = createStore();
  const dispatched: unknown[] = [];
  const dispatch = store.dispatch;
  store.dispatch = ((action: Parameters<typeof dispatch>[0]) => {
    dispatched.push(action);
    return dispatch(action);
  }) as typeof dispatch;
  render(
    <Provider store={store}>
      <App />
    </Provider>,
  );
  return { store, dispatched };
};
const type = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const click = (name: RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const startCheckout = async () => {
  fireEvent.click(await screen.findByRole('button', { name: /pagar con tarjeta/i }));
  await screen.findByRole('dialog');
};

const fillCard = () => {
  type(/número de tarjeta/i, '4242 4242 4242 4242');
  type(/vence/i, '12/29');
  type(/cvc/i, '987');
  type(/nombre en la tarjeta/i, 'ANA TORRES');
  click(/continuar con la entrega/i);
};
const fillDelivery = () => {
  type(/nombre completo/i, 'Ana Torres');
  type(/correo/i, 'ana@example.com');
  type(/celular/i, '300 123 4567');
  type(/dirección/i, 'Calle 45 # 12-30');
  type(/ciudad/i, 'Bogotá');
  type(/departamento/i, 'Cundinamarca');
  click(/ver resumen/i);
};

beforeEach(() => localStorage.clear());

describe('producto y formularios', () => {
  it('muestra el producto, permite cambiar de origen y abre la tarjeta', async () => {
    fakeApi();
    const { store } = open();

    expect(await screen.findByRole('heading', { name: 'Huila' })).toBeInTheDocument();
    expect(screen.getByText('Quedan 8')).toBeInTheDocument();

    click(/nariño/i);
    expect(screen.getByRole('heading', { name: 'Nariño' })).toBeInTheDocument();

    click(/pagar con tarjeta/i);
    expect(await screen.findByRole('dialog', { name: /tu tarjeta/i })).toBeInTheDocument();
    expect(store.getState().checkout.productId).toBe('p-2');
  });

  it('sin unidades no deja comprar', async () => {
    fakeApi().stock(0);
    open();

    expect(await screen.findByRole('button', { name: /agotado/i })).toBeDisabled();
  });

  it('si el catálogo falla, permite reintentar', async () => {
    fakeApi().fail('/products', 500);
    open();

    fireEvent.click(await screen.findByRole('button', { name: /reintentar/i }));
    expect(await screen.findByRole('heading', { name: 'Huila' })).toBeInTheDocument();
  });

  it('explica qué está mal en la tarjeta', async () => {
    fakeApi();
    open();
    await startCheckout();

    type(/número de tarjeta/i, '4242 4242 4242 4241');
    click(/continuar con la entrega/i);

    expect(await screen.findByText(/revisa el número/i)).toBeInTheDocument();
    expect(screen.getByText(/fecha no válida/i)).toBeInTheDocument();
  });

  it('avisa si la pasarela no responde y deja reintentar', async () => {
    fakeApi().fail('/tokens/cards', 'network');
    open();
    await startCheckout();

    fillCard();

    expect(await screen.findByRole('alert')).toHaveTextContent(/no pudimos validar/i);
  });

  it('llega al resumen sin guardar número ni CVC en ningún sitio', async () => {
    fakeApi();
    const { store, dispatched } = open();
    await startCheckout();

    fillCard();
    expect(await screen.findByRole('dialog', { name: /a dónde va/i })).toBeInTheDocument();
    fillDelivery();

    await waitFor(() => expect(store.getState().checkout.step).toBe('summary'));
    expect(store.getState().checkout.card).toMatchObject({ brand: 'VISA', last4: '4242' });
    const everything = JSON.stringify([
      dispatched,
      store.getState(),
      localStorage.getItem(STORAGE_KEY),
    ]);
    expect(everything).not.toMatch(/4242424242424242|4242 4242|"987"/);
  });
});

const toSummary = async () => {
  const view = open();
  await startCheckout();
  fillCard();
  await screen.findByRole('dialog', { name: /a dónde va/i });
  fillDelivery();
  await screen.findByRole('heading', { name: /tu pedido/i });
  return view;
};
const acceptAndPay = async () => {
  for (const box of await screen.findAllByRole('checkbox')) fireEvent.click(box);
  await waitFor(() => expect(screen.getByRole('button', { name: /^pagar/i })).toBeEnabled());
  click(/^pagar/i);
};

describe('resumen, pago y resultado', () => {
  it('no deja pagar sin las dos aceptaciones', async () => {
    fakeApi();
    await toSummary();

    const boxes = await screen.findAllByRole('checkbox');
    fireEvent.click(boxes[0]!);

    expect(screen.getByRole('button', { name: /^pagar/i })).toBeDisabled();
    expect(screen.getByRole('link', { name: /privacidad/i })).toHaveAttribute(
      'href',
      'https://docs.test/a',
    );
  });

  it('aprobado: muestra el comprobante y vuelve al producto sin datos guardados', async () => {
    const api = fakeApi();
    api.settle('APPROVED');
    const { store } = await toSummary();

    await acceptAndPay();

    expect(await screen.findByRole('heading', { name: /pago aprobado/i })).toBeInTheDocument();
    expect(screen.getByText('TX-1')).toBeInTheDocument();
    expect(await screen.findByText('Bogotá, Cundinamarca')).toBeInTheDocument();
    expect(store.getState().checkout.buyer).toBeUndefined();
    click(/volver a la tienda/i);
    expect(await screen.findByRole('button', { name: /pagar con tarjeta/i })).toBeInTheDocument();
  });

  it('rechazado: permite otra tarjeta sin volver a escribir la entrega', async () => {
    const api = fakeApi();
    api.settle('DECLINED');
    const { store } = await toSummary();
    await acceptAndPay();

    fireEvent.click(await screen.findByRole('button', { name: /probar con otra tarjeta/i }));
    expect(localStorage.getItem(STORAGE_KEY)).toContain('"step":"card"');
    fillCard();

    await waitFor(() => expect(store.getState().checkout.step).toBe('summary'));
    expect(api.charges.size).toBe(1);
  });

  it('pendiente: no ofrece salir, sigue consultando y termina solo', async () => {
    const api = fakeApi();
    await toSummary();
    await acceptAndPay();

    expect(await screen.findByRole('heading', { name: /confirmando/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /volver/i })).not.toBeInTheDocument();
    api.settle('APPROVED');

    expect(
      await screen.findByRole('heading', { name: /pago aprobado/i }, { timeout: 6000 }),
    ).toBeInTheDocument();
  }, 10_000);

  it('al recargar con el cobro enviado consulta y no vuelve a cobrar', async () => {
    const api = fakeApi();
    await toSummary();
    await acceptAndPay();
    await screen.findByRole('heading', { name: /confirmando/i });
    cleanup();

    open();

    expect(await screen.findByRole('heading', { name: /confirmando/i })).toBeInTheDocument();
    expect(api.posts('/transactions/tx-1/payment')).toHaveLength(1);
  });

  it('si la API dice que no se envió el cobro, pide la tarjeta y repite la misma clave', async () => {
    const api = fakeApi();
    api.fail('/transactions/tx-1/payment', 'network');
    await toSummary();
    await acceptAndPay();

    expect(
      await screen.findByRole('dialog', { name: /tu tarjeta/i }, { timeout: 6000 }),
    ).toBeInTheDocument();
    fillCard();
    await screen.findByRole('heading', { name: /tu pedido/i });
    await acceptAndPay();

    await waitFor(() => expect(api.posts('/transactions/tx-1/payment')).toHaveLength(2));
    const [first, second] = api.posts('/transactions/tx-1/payment');
    expect(second!.key).toBe(first!.key);
  }, 15_000);
});
