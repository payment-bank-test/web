import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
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
  type(/^mes/i, '12');
  type(/^año/i, '29');
  type(/cvc/i, '987');
  type(/nombre en la tarjeta/i, 'ANA TORRES');
  click(/continuar con la entrega/i);
};
const fillDelivery = () => {
  type(/nombre completo/i, 'Ana Torres');
  type(/correo/i, 'ana@example.com');
  type(/celular/i, '300 123 4567');
  type(/dirección/i, 'Calle 45 # 12-30');
  type(/departamento/i, 'Antioquia');
  type(/ciudad/i, 'Medellín');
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
    expect(await screen.findByText(/elige mes y año/i)).toBeInTheDocument();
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

const value = (label: RegExp) => (screen.getByLabelText(label) as HTMLInputElement).value;

describe('escribir en los formularios', () => {
  it('la tarjeta no admite letras ni signos y avisa mientras se escribe', async () => {
    fakeApi();
    open();
    await startCheckout();

    type(/número de tarjeta/i, '42a4-2');
    type(/cvc/i, 'a1.2/34');
    type(/nombre en la tarjeta/i, 'Ana 3 Torres!');

    expect(value(/número de tarjeta/i)).toBe('4242');
    expect(value(/cvc/i)).toBe('123');
    expect(value(/nombre en la tarjeta/i)).toBe('Ana Torres');
    expect(screen.getByText(/faltan 12 dígitos/i)).toBeInTheDocument();
    type(/número de tarjeta/i, '4242424242424241');
    expect(screen.getByText(/revisa el número/i)).toBeInTheDocument();
    type(/número de tarjeta/i, '5555555555554444');
    expect(screen.getByRole('img', { name: 'Mastercard' })).toBeInTheDocument();
    expect(screen.queryByText(/revisa el número/i)).not.toBeInTheDocument();
  });

  it('el texto de ayuda de la fecha no se puede elegir', async () => {
    fakeApi();
    open();
    await startCheckout();

    for (const label of [/^mes/i, /^año/i]) {
      const [hint] = (screen.getByLabelText(label) as HTMLSelectElement).options;
      expect(hint).toBeDisabled();
      expect(hint).not.toBeVisible();
    }
  });

  it('una fecha vencida se dice sin pulsar el botón', async () => {
    fakeApi();
    open();
    await startCheckout();

    type(/^mes/i, '01');
    type(/^año/i, String(new Date().getFullYear() % 100));

    expect(
      new Date().getMonth() > 0 ? screen.getByText(/ya venció/i) : screen.getByLabelText(/^mes/i),
    ).toBeInTheDocument();
  });

  it('la dirección conserva el guion largo y los paréntesis', async () => {
    fakeApi();
    open();
    await startCheckout();
    fillCard();
    await screen.findByRole('dialog', { name: /a dónde va/i });

    type(/dirección/i, 'Calle 45 # 12–30 (Torre 2)');

    expect(value(/dirección/i)).toBe('Calle 45 # 12-30 (Torre 2)');
  });

  it('el error de la fecha queda unido a sus listas', async () => {
    fakeApi();
    open();
    await startCheckout();

    click(/continuar/i);

    await screen.findByText(/elige mes y año/i);
    for (const label of [/^mes/i, /^año/i]) {
      expect(screen.getByLabelText(label)).toHaveAttribute('aria-invalid', 'true');
      expect(screen.getByLabelText(label)).toHaveAccessibleDescription(/elige mes y año/i);
    }
  });

  it('el celular se queda en 10 dígitos, quita el +57 y dice cuántos faltan', async () => {
    fakeApi();
    open();
    await startCheckout();
    fillCard();
    await screen.findByRole('dialog', { name: /a dónde va/i });

    type(/celular/i, '300abc12');
    expect(value(/celular/i)).toBe('30012');
    expect(screen.getByText(/faltan 5 dígitos/i)).toBeInTheDocument();
    type(/celular/i, '30012345678999');
    expect(value(/celular/i)).toBe('3001234567');
    type(/celular/i, '+57 300 123 4567');
    expect(value(/celular/i)).toBe('3001234567');
    type(/nombre completo/i, 'Ana 99');
    expect(value(/nombre completo/i)).toBe('Ana ');
    type(/correo/i, 'ana@');
    fireEvent.blur(screen.getByLabelText(/correo/i));
    expect(screen.getByText(/correo no válido/i)).toBeInTheDocument();
  });
});

describe('departamento y ciudad', () => {
  const toDelivery = async () => {
    fakeApi();
    open();
    await startCheckout();
    fillCard();
    await screen.findByRole('dialog', { name: /a dónde va/i });
  };

  it('se busca escribiendo y la ciudad solo ofrece las del departamento', async () => {
    await toDelivery();
    const department = screen.getByRole('combobox', { name: /departamento/i });

    act(() => department.focus());
    type(/departamento/i, 'nari');
    fireEvent.keyDown(department, { key: 'Enter' });
    expect(value(/departamento/i)).toBe('Nariño');

    act(() => screen.getByRole('combobox', { name: /ciudad/i }).focus());
    type(/ciudad/i, 'la un');
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['La Unión']);
    fireEvent.click(screen.getByRole('option', { name: 'La Unión' }));
    expect(value(/ciudad/i)).toBe('La Unión');

    type(/departamento/i, 'Antioquia');
    expect(value(/ciudad/i)).toBe('');
  });

  it('Enter sobre una ciudad ya elegida no la cambia', async () => {
    await toDelivery();
    type(/departamento/i, 'Antioquia');
    type(/ciudad/i, 'Medellín');
    const city = screen.getByRole('combobox', { name: /ciudad/i });

    act(() => city.focus());
    fireEvent.keyDown(city, { key: 'Enter' });

    expect(value(/ciudad/i)).toBe('Medellín');
  });

  it('tras Escape la lista se vuelve a abrir, y la flecha arriba va a la última', async () => {
    await toDelivery();
    const department = screen.getByRole('combobox', { name: /departamento/i });
    act(() => department.focus());
    fireEvent.keyDown(department, { key: 'Escape' });
    expect(department).toHaveAttribute('aria-expanded', 'false');

    fireEvent.keyDown(department, { key: 'ArrowDown' });
    expect(department).toHaveAttribute('aria-expanded', 'true');
    fireEvent.keyDown(department, { key: 'ArrowUp' });
    fireEvent.keyDown(department, { key: 'Enter' });
    expect(value(/departamento/i)).toBe('Vichada');
    fireEvent.click(department);
    expect(department).toHaveAttribute('aria-expanded', 'true');
  });

  it('un autocompletado sin foco no deja listas abiertas', async () => {
    await toDelivery();

    type(/departamento/i, 'Antioquia');

    expect(screen.queryAllByRole('option', { name: 'Antioquia' })).toHaveLength(0);
  });

  it('con Bogotá en Cundinamarca dice cómo arreglarlo', async () => {
    await toDelivery();
    type(/departamento/i, 'Cundinamarca');
    type(/ciudad/i, 'Bogotá');
    fireEvent.blur(screen.getByRole('combobox', { name: /ciudad/i }));

    expect(screen.getByText(/elige el departamento Bogotá, D\.C\./i)).toBeInTheDocument();
  });

  it('Bogotá tiene una sola ciudad y queda elegida', async () => {
    await toDelivery();

    type(/departamento/i, 'Distrito Capital de Bogota');
    fireEvent.blur(screen.getByRole('combobox', { name: /departamento/i }));

    expect(value(/departamento/i)).toBe('Bogotá, D.C.');
    expect(value(/ciudad/i)).toBe('Bogotá, D.C.');
  });

  it('una ciudad de otro departamento no pasa', async () => {
    await toDelivery();

    type(/departamento/i, 'Antioquia');
    type(/ciudad/i, 'Cali');
    fireEvent.blur(screen.getByRole('combobox', { name: /ciudad/i }));

    expect(screen.getByText(/elige una ciudad de la lista/i)).toBeInTheDocument();
  });
});

const stage = () => screen.getByRole('list', { name: /avance/i }).querySelector('[aria-current]');

describe('esperas', () => {
  it('cada etapa aparece con su respuesta y el cobro sale una sola vez', async () => {
    const api = fakeApi();
    const create = api.hold('/transactions');
    const payment = api.hold('/transactions/tx-1/payment');
    await toSummary();
    await acceptAndPay();

    await waitFor(() => expect(stage()).toHaveTextContent('Preparando tu pedido'));
    create();
    await waitFor(() => expect(stage()).toHaveTextContent('Enviando el pago'));
    payment();
    await waitFor(() => expect(stage()).toHaveTextContent('Esperando al banco'), { timeout: 6000 });

    const delivery = api.hold('/deliveries/d-1');
    const products = api.hold('/products');
    api.stock(7);
    api.settle('APPROVED');
    expect(
      await screen.findByRole('heading', { name: /pago aprobado/i }, { timeout: 6000 }),
    ).toBeInTheDocument();
    expect(screen.getByText('Preparando la entrega…')).toBeInTheDocument();
    expect(screen.getByText('Actualizando…')).toBeInTheDocument();
    expect(screen.queryByText('8 bolsas')).not.toBeInTheDocument();
    delivery();
    products();

    expect(await screen.findByText('Bogotá, Cundinamarca')).toBeInTheDocument();
    expect(await screen.findByText('7 bolsas')).toBeInTheDocument();
    expect(api.posts('/transactions/tx-1/payment')).toHaveLength(1);
  }, 30_000);

  it('la portada abre en un café con unidades', async () => {
    fakeApi().sellOutFirst();
    open();

    expect(await screen.findByRole('heading', { name: 'Nariño' })).toBeInTheDocument();
  });
});
