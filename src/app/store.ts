import { configureStore, type Middleware, type ThunkAction, type Action } from '@reduxjs/toolkit';
import { useDispatch, useSelector } from 'react-redux';
import {
  busyChanged,
  checkoutReducer,
  draftChanged,
  initialCheckout,
  restored,
  type CheckoutState,
} from '../features/checkout/checkoutSlice';
import { loadState, saveDraft, saveState, STORAGE_KEY } from '../features/checkout/persistence';
import { api } from '../shared/api';

/** Estado al volver: sin token de tarjeta, el resumen la pide de nuevo. */
const resume = (): CheckoutState => {
  const saved = loadState();
  if (!saved) return initialCheckout;
  // Con un cobro enviado, lo primero es consultarlo.
  const step = saved.paymentKey ? 'result' : saved.step === 'summary' ? 'card' : saved.step;
  return { ...saved, step, busy: false };
};

/** Guarda cada cambio propio del flujo; lo que llega de otra pestaña no se reescribe. */
const persist: Middleware = (store) => (next) => (action) => {
  const result = next(action);
  const { type } = action as Action;
  // Lo de memoria no se guarda: escribir antes de leer pisaría a la otra pestaña.
  const memoryOnly = restored.match(action) || busyChanged.match(action);
  if (draftChanged.match(action)) {
    saveDraft((store.getState() as { checkout: CheckoutState }).checkout.draft);
  } else if (type.startsWith('checkout/') && !memoryOnly) {
    saveState((store.getState() as { checkout: CheckoutState }).checkout);
  }
  return result;
};

export const createStore = () => {
  const store = configureStore({
    reducer: { checkout: checkoutReducer, [api.reducerPath]: api.reducer },
    preloadedState: { checkout: resume() },
    middleware: (defaults) => defaults().concat(api.middleware, persist),
  });
  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY) store.dispatch(restored(loadState()));
  });
  return store;
};

export type AppStore = ReturnType<typeof createStore>;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];
export type AppThunk<R = void> = ThunkAction<R, RootState, unknown, Action>;
export const useAppSelector = useSelector.withTypes<RootState>();
export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
