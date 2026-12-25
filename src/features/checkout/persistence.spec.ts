import { createStore } from '../../app/store';
import { buyer, card } from '../../test/fakeApi';
import {
  buyerEntered,
  cardEntered,
  finished,
  paymentStarted,
  productChosen,
} from './checkoutSlice';
import { loadState, STORAGE_KEY } from './persistence';

const summary = () => {
  const store = createStore();
  store.dispatch(productChosen('p-1'));
  store.dispatch(cardEntered({ card, token: 'tok_test' }));
  store.dispatch(buyerEntered(buyer));
  return store;
};
const age = (hours: number) => {
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)!);
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ ...saved, savedAt: Date.now() - hours * 3_600_000 }),
  );
};

beforeEach(() => localStorage.clear());

describe('lo que sobrevive a una recarga', () => {
  it('conserva los datos y pide la tarjeta otra vez', () => {
    summary();

    expect(createStore().getState().checkout).toMatchObject({ step: 'card', buyer, card });
    expect(localStorage.getItem(STORAGE_KEY)).not.toContain('tok_test');
  });

  it('a las 24 horas se descarta, salvo que haya un cobro pendiente', () => {
    const store = summary();
    age(25);
    expect(loadState()).toBeUndefined();

    store.dispatch(paymentStarted('k'));
    age(25);
    expect(loadState()).toMatchObject({ paymentKey: 'k', step: 'result' });
  });

  it('al terminar borra los datos personales', () => {
    const store = summary();
    store.dispatch(finished({ approved: false }));

    expect(localStorage.getItem(STORAGE_KEY)).not.toMatch(/ana@example|Calle 45/);
  });

  it.each(['no es json', '{"version":0}'])('ignora un estado ilegible: %s', (raw) => {
    localStorage.setItem(STORAGE_KEY, raw);

    expect(createStore().getState().checkout.step).toBe('product');
  });

  it('sigue a otra pestaña', () => {
    const store = createStore();
    summary();
    window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY }));

    expect(store.getState().checkout.productId).toBe('p-1');
  });
});

describe('datos personales guardados', () => {
  const personal = /ana@example|3001234567|Calle 45|Ana Torres/;

  it('lo caducado o ilegible se elimina del navegador', () => {
    summary();
    age(25);
    loadState();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();

    localStorage.setItem(STORAGE_KEY, 'no es json');
    loadState();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('con un cobro enviado solo queda lo necesario para consultarlo', () => {
    const store = summary();
    store.dispatch(paymentStarted('k'));

    expect(localStorage.getItem(STORAGE_KEY)).not.toMatch(personal);
    expect(loadState()).toMatchObject({ paymentKey: 'k' });
  });

  it('ni un cobro pendiente se conserva más de una semana', () => {
    summary().dispatch(paymentStarted('k'));
    age(24 * 8);

    expect(loadState()).toBeUndefined();
  });
});
