import type { CheckoutState, Saved } from './checkoutSlice';

export const STORAGE_KEY = 'checkout';
const VERSION = 1;
const DAY = 24 * 3_600_000;

/** Lo guardado, o nada si es ilegible, de otra versión o viejo sin cobro pendiente. */
export const loadState = (): Saved | undefined => {
  try {
    const { version, savedAt, ...saved } = JSON.parse(localStorage.getItem(STORAGE_KEY)!);
    if (version !== VERSION) return undefined;
    if (!saved.paymentKey && Date.now() - savedAt > DAY) return undefined;
    return saved as Saved;
  } catch {
    return undefined;
  }
};

/** Se escriben los campos uno a uno: nada nuevo se guarda sin decidirlo. */
export const saveState = (state: CheckoutState) => {
  const { step, productId, buyer, card, create, purchase, paymentKey } = state;
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: VERSION,
        savedAt: Date.now(),
        step,
        productId,
        buyer,
        card,
        create,
        purchase,
        paymentKey,
      }),
    );
  } catch {
    // Sin almacenamiento la compra sigue en memoria.
  }
};
