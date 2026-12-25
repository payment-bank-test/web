import { createStore } from '../../app/store';
import { buyer, card, fakeApi } from '../../test/fakeApi';
import { buyerEntered, cardEntered, productChosen, stepChanged } from './checkoutSlice';
import { pay } from './pay';
import { STORAGE_KEY } from './persistence';

const ready = () => {
  const store = createStore();
  store.dispatch(productChosen('p-1'));
  store.dispatch(cardEntered({ card, token: 'tok_test' }));
  store.dispatch(buyerEntered(buyer));
  return store;
};
const stored = () => JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');

beforeEach(() => localStorage.clear());

describe('pagar', () => {
  it('crea la compra, envía un cobro y guarda lo necesario para retomarlo', async () => {
    const api = fakeApi();
    const store = ready();

    await store.dispatch(pay(5300000));

    expect(api.charges.size).toBe(1);
    expect(store.getState().checkout).toMatchObject({ step: 'result', busy: false });
    expect(stored()).toMatchObject({ step: 'result', purchase: { id: 'tx-1', token: 'key-1' } });
    expect(stored()).not.toHaveProperty('cardToken');
  });

  it('con dos pestañas solo hay un cobro', async () => {
    const api = fakeApi();
    const [one, two] = [ready(), ready()];

    await one.dispatch(pay(5300000));
    await two.dispatch(pay(5300000));

    expect(api.charges.size).toBe(1);
    expect(api.posts('/transactions/tx-1/payment')).toHaveLength(1);
    expect(two.getState().checkout.step).toBe('result');
  });

  it('sin respuesta del pago, reintentar usa la misma clave también tras recargar', async () => {
    const api = fakeApi();
    api.fail('/transactions/tx-1/payment', 'network');
    await ready().dispatch(pay(5300000));

    const reloaded = createStore();
    reloaded.dispatch(cardEntered({ card, token: 'tok_nuevo' }));
    await reloaded.dispatch(pay(5300000));

    const sent = api.posts('/transactions/tx-1/payment');
    expect(sent).toHaveLength(2);
    expect(sent[1]!.key).toBe(sent[0]!.key);
    expect(api.posts('/transactions')).toHaveLength(1);
  });

  it('con un cobro enviado no se puede editar ni empezar otra compra', async () => {
    fakeApi();
    const store = ready();
    await store.dispatch(pay(5300000));

    store.dispatch(productChosen('p-2'));
    store.dispatch(buyerEntered({ ...buyer, city: 'Cali' }));
    store.dispatch(stepChanged('product'));

    expect(store.getState().checkout).toMatchObject({ productId: 'p-1', step: 'result' });
    expect(store.getState().checkout.buyer?.city).toBe('Bogotá');
  });

  it('reintentar la creación repite la clave; cambiar los datos la renueva', async () => {
    const api = fakeApi();
    api.fail('/transactions', 'network', 'network');
    const store = ready();

    await store.dispatch(pay(5300000));
    await store.dispatch(pay(5300000));
    store.dispatch(buyerEntered({ ...buyer, city: 'Cali' }));
    await store.dispatch(pay(5300000));

    const [first, second, third] = api.posts('/transactions');
    expect(second!.key).toBe(first!.key);
    expect(third!.key).not.toBe(first!.key);
  });

  it('si el total cambió, lo muestra y no cobra', async () => {
    const api = fakeApi({ total: 5500000 });
    const store = ready();

    await store.dispatch(pay(5300000));

    expect(api.charges.size).toBe(0);
    expect(store.getState().checkout).toMatchObject({
      notice: 'price-changed',
      step: 'summary',
      purchase: { amounts: { total_in_cents: 5500000 } },
    });
  });

  it.each(['/transactions', '/transactions/tx-1/payment'])(
    'sin unidades en %s vuelve al producto y olvida la compra',
    async (path) => {
      fakeApi().fail(path, 'OUT_OF_STOCK');
      const store = ready();

      await store.dispatch(pay(5300000));

      expect(store.getState().checkout).toMatchObject({ step: 'product', notice: 'sold-out' });
      expect(store.getState().checkout.purchase).toBeUndefined();
    },
  );

  it('si la API rechaza el envío, pide la tarjeta de nuevo', async () => {
    fakeApi().fail('/transactions/tx-1/payment', 'VALIDATION_FAILED');
    const store = ready();

    await store.dispatch(pay(5300000));

    expect(store.getState().checkout).toMatchObject({ step: 'card', notice: 'card-again' });
    expect(store.getState().checkout.paymentKey).toBeUndefined();
  });

  it('sin documentos de aceptación no se envía el pago', async () => {
    const api = fakeApi();
    api.fail('/merchants/pub_test', 'network');
    const store = ready();

    await store.dispatch(pay(5300000));

    expect(api.charges.size).toBe(0);
    expect(store.getState().checkout.notice).toBe('offline');
  });
});
