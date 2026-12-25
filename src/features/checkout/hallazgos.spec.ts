import { createStore } from '../../app/store';
import { buyer, card, fakeApi } from '../../test/fakeApi';
import { confirmUnsent } from './confirmUnsent';
import {
  busyChanged,
  buyerEntered,
  cardEntered,
  paymentStarted,
  productChosen,
  purchaseCreated,
  restored,
  stepChanged,
} from './checkoutSlice';
import { pay } from './pay';
import { loadState } from './persistence';

const amounts = {
  product_in_cents: 4200000,
  base_fee_in_cents: 300000,
  delivery_fee_in_cents: 800000,
  total_in_cents: 5300000,
};
const purchase = { id: 'tx-1', token: 'key-1', amounts };
const ready = () => {
  const store = createStore();
  store.dispatch(productChosen('p-1'));
  store.dispatch(cardEntered({ card, token: 'tok_test' }));
  store.dispatch(buyerEntered(buyer));
  return store;
};

/** Candado del navegador, que las pruebas no traen. */
const fakeLocks = () => {
  let tail: Promise<unknown> = Promise.resolve();
  const request = (_name: string, work: () => Promise<unknown>) => {
    const run = tail.then(work);
    tail = run.catch(() => undefined);
    return run;
  };
  Object.defineProperty(navigator, 'locks', { value: { request }, configurable: true });
  return request;
};

beforeEach(() => localStorage.clear());
afterEach(() =>
  Object.defineProperty(navigator, 'locks', { value: undefined, configurable: true }),
);

describe('hallazgos de la revisión', () => {
  it('no pide la tarjeta mientras otra pestaña está enviando el cobro', async () => {
    const api = fakeApi();
    const lock = fakeLocks();
    const store = ready();
    store.dispatch(purchaseCreated(purchase));
    store.dispatch(paymentStarted('k'));
    let finishSending!: () => void;
    void lock('checkout', () => new Promise<void>((done) => (finishSending = done)));

    const checking = store.dispatch(confirmUnsent({ id: 'tx-1', token: 'key-1' }, 0));
    await new Promise((done) => setTimeout(done, 20));
    expect(api.calls).toHaveLength(0);
    finishSending();
    await checking;

    expect(store.getState().checkout.step).toBe('card');
  });

  it('con un cobro enviado, recargar o cerrar lleva a consultarlo', () => {
    const store = ready();
    store.dispatch(paymentStarted('k'));
    store.dispatch(stepChanged('card'));

    store.dispatch(stepChanged('product'));
    expect(store.getState().checkout.step).toBe('result');

    store.dispatch(stepChanged('card'));
    expect(createStore().getState().checkout.step).toBe('result');
  });

  it('mientras se envía no se puede cambiar lo que se está comprando', () => {
    const store = ready();
    store.dispatch(busyChanged(true));

    store.dispatch(stepChanged('delivery'));
    store.dispatch(buyerEntered({ ...buyer, city: 'Cali' }));
    store.dispatch(productChosen('p-2'));

    expect(store.getState().checkout).toMatchObject({ step: 'summary', productId: 'p-1' });
    expect(store.getState().checkout.buyer?.city).toBe('Bogotá');
  });

  it('no cobra con el token de una tarjeta distinta de la que se ve', () => {
    const store = ready();

    store.dispatch(restored({ ...loadState()!, card: { ...card, last4: '1111' } }));

    expect(store.getState().checkout.cardToken).toBeUndefined();
  });

  it('cambiar de producto olvida los importes de la compra anterior', () => {
    const store = ready();
    store.dispatch(purchaseCreated(purchase));

    store.dispatch(productChosen('p-2'));

    expect(store.getState().checkout.purchase).toBeUndefined();
  });

  it('si se agota, vuelve a pedir el catálogo', async () => {
    const api = fakeApi();
    api.fail('/transactions', 'OUT_OF_STOCK');
    const store = ready();
    const { api: client } = await import('../../shared/api');
    await store.dispatch(client.endpoints.products.initiate());

    await store.dispatch(pay(5300000));
    await new Promise((done) => setTimeout(done, 20));

    expect(api.calls.filter((c) => c.path === '/products')).toHaveLength(2);
  });
});
