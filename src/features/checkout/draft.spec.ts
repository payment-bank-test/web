import { createStore } from '../../app/store';
import {
  buyerEntered,
  cardEntered,
  draftChanged,
  paymentStarted,
  stepChanged,
} from './checkoutSlice';
import { loadState, STORAGE_KEY } from './persistence';

const buyer = {
  fullName: 'Ana Torres',
  email: 'ana@example.com',
  phone: '3001234567',
  addressLine: 'Calle 45 # 12-30',
  city: 'Bogotá, D.C.',
  region: 'Bogotá, D.C.',
};
const card = { card: { brand: 'VISA' as const, last4: '4242', installments: 1 }, token: 'tok' };

beforeEach(() => localStorage.clear());

describe('borrador de la entrega', () => {
  it('se guarda y vuelve al recargar, sin contar como comprador', () => {
    const store = createStore();
    store.dispatch(stepChanged('delivery'));
    store.dispatch(draftChanged({ fullName: 'Ana' }));

    const reloaded = createStore().getState().checkout;
    expect(reloaded.draft).toEqual({ fullName: 'Ana' });
    expect(reloaded.buyer).toBeUndefined();
  });

  it('con un borrador pendiente, tras la tarjeta se revisa la entrega', () => {
    const store = createStore();
    store.dispatch(buyerEntered(buyer));
    store.dispatch(stepChanged('delivery'));
    store.dispatch(draftChanged({ ...buyer, addressLine: 'Carrera 7' }));
    store.dispatch(cardEntered(card));

    expect(store.getState().checkout.step).toBe('delivery');
    store.dispatch(buyerEntered({ ...buyer, addressLine: 'Carrera 7 # 1-2' }));
    expect(store.getState().checkout).toMatchObject({ step: 'summary', draft: undefined });
  });

  it('con el cobro enviado no queda ni se acepta', () => {
    const store = createStore();
    store.dispatch(stepChanged('delivery'));
    store.dispatch(draftChanged({ fullName: 'Ana' }));
    store.dispatch(paymentStarted('clave'));
    store.dispatch(draftChanged({ fullName: 'Otra' }));

    expect(store.getState().checkout.draft).toBeUndefined();
    expect(localStorage.getItem(STORAGE_KEY)).not.toContain('Ana');
  });

  it('una pestaña atrasada no pisa el cobro de otra', () => {
    const stale = createStore();
    stale.dispatch(stepChanged('delivery'));
    const paying = createStore();
    paying.dispatch(paymentStarted('clave-de-otra-pestaña'));

    stale.dispatch(draftChanged({ fullName: 'Ana' }));

    expect(loadState()).toMatchObject({ paymentKey: 'clave-de-otra-pestaña', step: 'result' });
    expect(localStorage.getItem(STORAGE_KEY)).not.toContain('Ana');
  });

  it('sin nada guardado no escribe', () => {
    createStore().dispatch(draftChanged({ fullName: 'Ana' }));

    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});
